<?php

namespace Tests\Feature;

use App\Models\Patient;
use App\Models\Pendaftaran;
use Laravel\Sanctum\Sanctum;

class PortalPasienTest extends SalinaTestCase
{
    private function daftarLama(string $rm = 'RM-004218', string $lahir = '1997-05-14', int $ke = 0): string
    {
        return $this->postJson('/api/pendaftaran', $this->payloadLama($this->slot('Poli umum', $ke), $rm, $lahir))
            ->assertCreated()->json('data.kode_pendaftaran');
    }

    private function tokenPasien(string $identitas = 'RM-004218', string $lahir = '1997-05-14'): string
    {
        return $this->postJson('/api/pasien/login', ['identitas' => $identitas, 'tanggal_lahir' => $lahir])
            ->assertOk()->json('token');
    }

    public function test_verifikasi_pasien_lama_untuk_langkah_data_pasien(): void
    {
        $this->postJson('/api/pendaftaran/verifikasi-pasien', ['nomor_rekam_medis' => 'rm-004218', 'tanggal_lahir' => '1997-05-14'])
            ->assertOk()->assertJsonPath('data.nama_lengkap', 'Alya Rahmawati')->assertJsonPath('data.bpjs_samar', '0001 •••• ••218');

        $this->postJson('/api/pendaftaran/verifikasi-pasien', ['nomor_rekam_medis' => 'RM-004218', 'tanggal_lahir' => '1990-01-01'])
            ->assertStatus(404)->assertJsonPath('kode', 'PASIEN_TIDAK_DITEMUKAN');
    }

    public function test_keluhan_tersimpan_dan_tampil_di_detail(): void
    {
        $payload = $this->payloadLama($this->slot()) + ['keluhan' => 'Demam dua hari'];
        $kode = $this->postJson('/api/pendaftaran', $payload)->assertCreated()->assertJsonPath('data.keluhan', 'Demam dua hari')->json('data.kode_pendaftaran');

        $this->withToken($this->tokenPasien())->getJson("/api/pasien/kunjungan/{$kode}")
            ->assertOk()->assertJsonPath('data.keluhan', 'Demam dua hari')->assertJsonPath('posisi.sebelum_anda', 0);
    }

    public function test_login_pasien_dengan_rm_atau_kode_pendaftaran(): void
    {
        $kode = $this->daftarLama();

        $this->postJson('/api/pasien/login', ['identitas' => 'RM-004218', 'tanggal_lahir' => '1990-01-01'])
            ->assertStatus(401)->assertJsonPath('kode', 'KREDENSIAL_SALAH');
        $this->postJson('/api/pasien/login', ['identitas' => 'RM-999999', 'tanggal_lahir' => '1997-05-14'])
            ->assertStatus(401);

        $this->postJson('/api/pasien/login', ['identitas' => $kode, 'tanggal_lahir' => '1997-05-14'])
            ->assertOk()->assertJsonPath('pasien.nomor_rekam_medis', 'RM-004218');
        $this->postJson('/api/pasien/login', ['identitas' => 'rm-004218', 'tanggal_lahir' => '1997-05-14'])
            ->assertOk()->assertJsonPath('pasien.usia', 29);
    }

    public function test_beranda_menampilkan_antrian_aktif_dan_ringkasan(): void
    {
        $this->daftarLama('RM-003102', '1985-02-10');   // antrian U-001 milik orang lain
        $kode = $this->daftarLama();                      // U-002 milik Alya

        $res = $this->withToken($this->tokenPasien())->getJson('/api/pasien/beranda')->assertOk();
        $res->assertJsonPath('data.aktif.kode_pendaftaran', $kode)
            ->assertJsonPath('data.aktif.antrian.kode_antrian', 'U-002')
            ->assertJsonPath('data.posisi.sebelum_anda', 1)
            ->assertJsonPath('data.posisi.urutan', ['U-001', 'U-002'])
            ->assertJsonPath('data.ringkasan.selesai', 0)
            ->assertJsonPath('data.pasien.punya_bpjs', true);
    }

    public function test_riwayat_hanya_milik_pasien_sendiri(): void
    {
        $milikAlya = $this->daftarLama();
        $milikBudi = $this->daftarLama('RM-003102', '1985-02-10', 1);
        $token = $this->tokenPasien();

        $this->withToken($token)->getJson('/api/pasien/kunjungan')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('ringkasan.aktif', 1);
        $this->withToken($token)->getJson("/api/pasien/kunjungan/{$milikAlya}")->assertOk();
        $this->withToken($token)->getJson("/api/pasien/kunjungan/{$milikBudi}")->assertNotFound();
    }

    public function test_pasien_membatalkan_dari_portal(): void
    {
        $kode = $this->daftarLama();
        $token = $this->tokenPasien();

        $this->withToken($token)->postJson("/api/pasien/kunjungan/{$kode}/batal", ['alasan' => 'Berhalangan'])
            ->assertOk()->assertJsonPath('data.status_pendaftaran.nilai', 'dibatalkan');

        $this->withToken($token)->getJson('/api/pasien/beranda')->assertOk()
            ->assertJsonPath('data.aktif', null)->assertJsonPath('data.ringkasan.dibatalkan', 1);
    }

    public function test_token_pasien_dan_pegawai_tidak_bisa_saling_pakai(): void
    {
        $token = $this->tokenPasien();
        $this->withToken($token)->getJson('/api/resepsionis/dashboard')->assertForbidden();
        $this->withToken($token)->getJson('/api/pegawai/me')->assertForbidden();

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/pasien/beranda')->assertUnauthorized();

        $pegawai = $this->postJson('/api/pegawai/login', ['nama_pengguna' => 'nadia', 'password' => \Tests\Support\DataUji::SANDI])->json('token');
        $this->app['auth']->forgetGuards();
        $this->withToken($pegawai)->getJson('/api/pasien/beranda')->assertForbidden();
    }

    public function test_pengajuan_perubahan_data_sampai_ke_petugas(): void
    {
        $this->withToken($this->tokenPasien())
            ->postJson('/api/pasien/perubahan-data', ['pesan' => 'Ubah nomor WhatsApp menjadi 0812 9999 0000'])
            ->assertCreated();

        $this->app['auth']->forgetGuards();
        $this->loginResepsionis();
        $id = Patient::where('nomor_rekam_medis', 'RM-004218')->value('id_pasien');

        $res = $this->getJson("/api/resepsionis/pasien/{$id}")->assertOk()->assertJsonCount(1, 'data.permintaan_perubahan');
        $idPermintaan = $res->json('data.permintaan_perubahan.0.id_permintaan');

        $this->postJson("/api/resepsionis/perubahan-data/{$idPermintaan}/selesai")->assertOk();
        $this->postJson("/api/resepsionis/perubahan-data/{$idPermintaan}/selesai")->assertStatus(409);
        $this->getJson("/api/resepsionis/pasien/{$id}")->assertJsonCount(0, 'data.permintaan_perubahan');
    }

    public function test_petugas_menambah_dan_mengubah_pasien(): void
    {
        $this->loginResepsionis();

        $baru = $this->postJson('/api/resepsionis/pasien', [
            'nama_lengkap' => 'Dewi Lestari', 'jenis_kelamin' => 'perempuan', 'tanggal_lahir' => '1995-02-17',
            'nomor_telepon' => '+62 812-7788-0764', 'alamat' => 'Jl. Buah Batu No. 102, Bandung',
            'nik' => '3273051702950764', 'nomor_bpjs' => '0001234567764',
        ])->assertCreated()->assertJsonPath('data.nomor_telepon', '081277880764')->assertJsonPath('data.nik_samar', '3273 •••• •••• 0764');

        $id = $baru->json('data.id_pasien');
        $rm = $baru->json('data.nomor_rekam_medis');
        $this->assertMatchesRegularExpression('/^RM-\d{6}$/', $rm);

        // NIK ganda ditolak
        $this->postJson('/api/resepsionis/pasien', [
            'nama_lengkap' => 'Orang Lain', 'jenis_kelamin' => 'laki-laki', 'tanggal_lahir' => '1990-01-01',
            'nomor_telepon' => '081200000000', 'nik' => '3273051702950764',
        ])->assertStatus(422);

        // Ubah: NIK dikosongkan = tidak berubah
        $this->patchJson("/api/resepsionis/pasien/{$id}", ['alamat' => 'Jl. Baru 1', 'nik' => '', 'nama_lengkap' => 'Dewi Lestari Putri'])
            ->assertOk()->assertJsonPath('data.alamat', 'Jl. Baru 1')->assertJsonPath('data.nik_samar', '3273 •••• •••• 0764');
        $this->assertSame('Lestari Putri', Patient::find($id)->nama_belakang);

        $this->getJson('/api/resepsionis/pasien?jenis_kelamin=laki-laki&per_page=50')->assertOk()
            ->assertJsonMissing(['nama_lengkap' => 'Dewi Lestari Putri']);

        // Tanpa izin pasien.kelola
        $this->loginTerbatas('pasien.lihat');
        $this->postJson('/api/resepsionis/pasien', ['nama_lengkap' => 'X'])->assertForbidden();
    }

    public function test_rincian_slot_jadwal_menampilkan_pendaftar(): void
    {
        $slot = $this->slot();
        $this->postJson('/api/pendaftaran', $this->payloadLama($slot))->assertCreated();

        $this->loginResepsionis();
        $res = $this->getJson("/api/resepsionis/jadwal/{$slot->id_jadwal}/slot")->assertOk();
        $baris = collect($res->json('data'))->firstWhere('id_slot', $slot->id_slot);
        $this->assertSame(1, $baris['terpakai']);
        $this->assertSame(['Alya · U-001'], $baris['pendaftar']);
    }

    public function test_dokter_menyertakan_spesialisasi(): void
    {
        $id = \App\Models\HealthcareService::where('nama_layanan', 'Poli gigi')->value('id_healthcare_service');
        $this->getJson("/api/layanan/{$id}/dokter?tanggal=2026-12-07")->assertOk()
            ->assertJsonPath('data.0.dokter.spesialisasi', 'Dokter');
    }
}
