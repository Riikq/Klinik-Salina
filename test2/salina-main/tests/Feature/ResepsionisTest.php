<?php

namespace Tests\Feature;

use App\Models\Antrian;
use App\Models\Slot;

class ResepsionisTest extends SalinaTestCase
{
    private function daftarkan(?Slot $slot = null): Antrian
    {
        $id = $this->postJson('/api/pendaftaran', $this->payloadLama($slot ?? $this->slot()))
            ->assertCreated()->json('data.antrian.id_antrian');

        return Antrian::findOrFail($id);
    }

    public function test_endpoint_pegawai_wajib_login(): void
    {
        $this->getJson('/api/resepsionis/dashboard')->assertUnauthorized();
    }

    public function test_login_berhasil_dan_gagal(): void
    {
        $this->postJson('/api/pegawai/login', ['nama_pengguna' => 'nadia', 'password' => 'salah'])
            ->assertStatus(401)->assertJsonPath('kode', 'KREDENSIAL_SALAH');

        $token = $this->postJson('/api/pegawai/login', ['nama_pengguna' => 'nadia', 'password' => \Tests\Support\DataUji::SANDI])
            ->assertOk()->json('token');

        $this->withToken($token)->getJson('/api/pegawai/me')->assertOk()->assertJsonPath('data.nama_pengguna', 'nadia');
        $this->withToken($token)->getJson('/api/resepsionis/dashboard')->assertOk();
    }

    public function test_izin_dicek_per_endpoint(): void
    {
        $this->loginTerbatas('antrian.lihat');
        $antrian = $this->daftarkan();

        $this->postJson("/api/resepsionis/antrian/{$antrian->id_antrian}/panggil")->assertForbidden();
        $this->getJson('/api/resepsionis/antrian')->assertOk();
    }

    public function test_pasien_belum_checkin_tidak_bisa_dipanggil(): void
    {
        $this->loginResepsionis();
        $antrian = $this->daftarkan();

        $this->postJson("/api/resepsionis/antrian/{$antrian->id_antrian}/panggil")
            ->assertStatus(422)->assertJsonPath('kode', 'BELUM_CHECKIN');
    }

    public function test_alur_lengkap_validasi_panggil_periksa_selesai(): void
    {
        $this->loginResepsionis();
        $antrian = $this->daftarkan();
        $idDaftar = $antrian->id_pendaftaran;

        // BPJS Alya tercatat -> konfirmasi BPJS wajib
        $this->postJson("/api/resepsionis/pendaftaran/{$idDaftar}/validasi", [
            'identitas_sesuai' => true, 'kunjungan_sesuai' => true,
        ])->assertStatus(422)->assertJsonPath('kode', 'BPJS_WAJIB_DIKONFIRMASI');

        $this->postJson("/api/resepsionis/pendaftaran/{$idDaftar}/validasi", [
            'identitas_sesuai' => true, 'kunjungan_sesuai' => true, 'bpjs_aktif' => true,
        ])->assertOk()->assertJsonPath('data.status_pendaftaran.nilai', 'tervalidasi')
            ->assertJsonPath('data.antrian.status_antrian.nilai', 'menunggu');

        $this->postJson("/api/resepsionis/pendaftaran/{$idDaftar}/validasi", [
            'identitas_sesuai' => true, 'kunjungan_sesuai' => true, 'bpjs_aktif' => true,
        ])->assertStatus(409)->assertJsonPath('kode', 'SUDAH_CHECKIN');

        $this->assertDatabaseHas('appointment', ['id_appointment' => $antrian->pendaftaran->id_appointment, 'status' => 'arrived']);

        $url = "/api/resepsionis/antrian/{$antrian->id_antrian}";
        $this->postJson("$url/panggil")->assertOk()->assertJsonPath('data.status_antrian.nilai', 'dipanggil');
        $this->postJson("$url/panggil-ulang")->assertOk();
        $this->patchJson("$url/status", ['status' => 'sedang_diperiksa'])
            ->assertOk()->assertJsonPath('data.status_antrian.nilai', 'sedang_diperiksa');
        $this->assertDatabaseHas('encounter', ['id_appointment' => $antrian->pendaftaran->id_appointment, 'status' => 'in-progress']);

        $this->patchJson("$url/status", ['status' => 'selesai'])->assertOk();
        $this->assertDatabaseHas('encounter', ['id_appointment' => $antrian->pendaftaran->id_appointment, 'status' => 'finished']);
        $this->assertDatabaseHas('pendaftaran', ['id_pendaftaran' => $idDaftar, 'status_pendaftaran' => 'selesai']);
        $this->assertDatabaseHas('appointment', ['id_appointment' => $antrian->pendaftaran->id_appointment, 'status' => 'fulfilled']);

        // status final tidak bisa diubah lagi
        $this->patchJson("$url/status", ['status' => 'menunggu'])->assertStatus(422);

        // riwayat: menunggu, dipanggil, dipanggil (ulang), sedang_diperiksa, selesai
        $this->assertSame(5, $antrian->riwayat()->count());
    }

    public function test_pembatalan_wajib_konfirmasi_dan_membebaskan_kuota(): void
    {
        $this->loginResepsionis();
        $slot = $this->slot();
        $antrian = $this->daftarkan($slot);
        $url = "/api/resepsionis/antrian/{$antrian->id_antrian}/status";

        $this->patchJson($url, ['status' => 'dibatalkan'])
            ->assertStatus(422)->assertJsonPath('kode', 'KONFIRMASI_DIPERLUKAN');

        $this->patchJson($url, ['status' => 'dibatalkan', 'konfirmasi' => true, 'alasan' => 'Pasien pulang'])->assertOk();

        $this->assertDatabaseHas('pendaftaran', ['id_pendaftaran' => $antrian->id_pendaftaran, 'status_pendaftaran' => 'dibatalkan']);
        $this->assertSame(1, $slot->fresh()->sisaKuota());
    }

    public function test_lewati_menunda_giliran_tanpa_membatalkan(): void
    {
        $this->loginResepsionis();
        $pertama = $this->daftarkan($this->slot('Poli umum', 0));

        $kedua = Antrian::findOrFail($this->postJson('/api/pendaftaran', $this->payloadBaru($this->slot('Poli umum', 0)))
            ->json('data.antrian.id_antrian'));

        foreach ([$pertama, $kedua] as $a) {
            $this->postJson("/api/resepsionis/pendaftaran/{$a->id_pendaftaran}/validasi", [
                'identitas_sesuai' => true, 'kunjungan_sesuai' => true, 'bpjs_aktif' => true,
            ])->assertOk();
        }

        $this->postJson("/api/resepsionis/antrian/{$pertama->id_antrian}/lewati")
            ->assertOk()->assertJsonPath('data.status_antrian.nilai', 'menunggu')->assertJsonPath('data.dilewati', true);

        // yang berikutnya sekarang adalah antrian kedua
        $idLayanan = $pertama->jadwal->id_healthcare_service;
        $this->postJson("/api/resepsionis/layanan/{$idLayanan}/panggil-berikutnya")
            ->assertOk()->assertJsonPath('data.kode_antrian', $kedua->kode_antrian);
    }

    public function test_dashboard_dan_pencarian(): void
    {
        $this->loginResepsionis();
        $a = $this->daftarkan();
        $this->postJson('/api/pendaftaran', $this->payloadLama($this->slot('Poli gigi'), 'RM-003102', '1985-02-10'))->assertCreated();

        $this->getJson('/api/resepsionis/dashboard')->assertOk()
            ->assertJsonPath('data.ringkasan.total', 2)
            ->assertJsonPath('data.ringkasan.menunggu', 2)
            ->assertJsonPath('data.per_poli.0.total', 1)
            ->assertJsonPath('data.per_poli.1.total', 1);

        $this->getJson('/api/resepsionis/antrian?q=Alya')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.kode_antrian', $a->kode_antrian);
        $this->getJson('/api/resepsionis/antrian?status=selesai')->assertOk()->assertJsonCount(0, 'data');

        $this->getJson('/api/resepsionis/pendaftaran/cari?q='.$a->pendaftaran->kode_pendaftaran)
            ->assertOk()->assertJsonPath('jumlah', 1)
            ->assertJsonPath('data.0.pasien.nik_samar', '3273 •••• •••• 0218');
    }

    public function test_data_pasien_dan_jadwal_dokter(): void
    {
        $this->loginResepsionis();
        $this->daftarkan();

        $this->getJson('/api/resepsionis/pasien?q=RM-004218')->assertOk()
            ->assertJsonPath('data.0.nama_lengkap', 'Alya Rahmawati')
            ->assertJsonPath('data.0.bpjs_samar', '0001 •••• ••218');

        $id = \App\Models\Patient::where('nomor_rekam_medis', 'RM-004218')->value('id_pasien');
        $this->getJson("/api/resepsionis/pasien/{$id}")->assertOk()->assertJsonCount(1, 'data.riwayat_kunjungan');

        $jadwal = $this->getJson('/api/resepsionis/jadwal')->assertOk()->json('data.jadwal');
        $this->assertSame(1, collect($jadwal)->sum('kuota_terpakai'));
    }
}
