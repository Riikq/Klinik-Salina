<?php

namespace Tests\Feature;

use App\Models\Patient;

class PendaftaranTest extends SalinaTestCase
{
    public function test_daftar_pasien_baru_menerbitkan_kode_pendaftaran_dan_nomor_antrian(): void
    {
        $res = $this->postJson('/api/pendaftaran', $this->payloadBaru($this->slot()));

        $res->assertCreated()
            ->assertJsonPath('data.kode_pendaftaran', 'SLN-071226-001')
            ->assertJsonPath('data.antrian.kode_antrian', 'U-001')
            ->assertJsonPath('data.antrian.status_antrian.nilai', 'menunggu')
            ->assertJsonPath('data.status_pendaftaran.nilai', 'terdaftar')
            ->assertJsonPath('data.pasien.nomor_rekam_medis', 'RM-004219');

        $this->assertDatabaseHas('patient', ['nama_lengkap' => 'Rina Wulandari', 'nomor_telepon' => '081234567001']);
        $this->assertDatabaseHas('appointment', ['status' => 'booked']);
    }

    public function test_nomor_antrian_dihitung_per_poli_dan_kode_pendaftaran_berurutan_per_hari(): void
    {
        $this->postJson('/api/pendaftaran', $this->payloadBaru($this->slot('Poli umum')))->assertCreated();

        $kedua = $this->postJson('/api/pendaftaran', $this->payloadLama($this->slot('Poli umum')))->assertCreated();
        $kedua->assertJsonPath('data.antrian.kode_antrian', 'U-002')
            ->assertJsonPath('data.kode_pendaftaran', 'SLN-071226-002');

        $gigi = $this->postJson('/api/pendaftaran', $this->payloadLama($this->slot('Poli gigi'), 'RM-003102', '1985-02-10'))
            ->assertCreated();
        $gigi->assertJsonPath('data.antrian.kode_antrian', 'G-001')
            ->assertJsonPath('data.kode_pendaftaran', 'SLN-071226-003');
    }

    public function test_kuota_slot_penuh_ditolak(): void
    {
        $slot = $this->slot();

        $this->postJson('/api/pendaftaran', $this->payloadBaru($slot))->assertCreated();
        $this->postJson('/api/pendaftaran', $this->payloadLama($slot))
            ->assertStatus(409)->assertJsonPath('kode', 'KUOTA_PENUH');

        $this->assertSame('busy', $slot->fresh()->status);
    }

    public function test_pasien_tidak_bisa_daftar_ganda_di_poli_dan_tanggal_yang_sama(): void
    {
        $this->postJson('/api/pendaftaran', $this->payloadLama($this->slot('Poli umum', 0)))->assertCreated();

        $this->postJson('/api/pendaftaran', $this->payloadLama($this->slot('Poli umum', 1)))
            ->assertStatus(409)->assertJsonPath('kode', 'PENDAFTARAN_GANDA');
    }

    public function test_pasien_lama_harus_cocok_nomor_rm_dan_tanggal_lahir(): void
    {
        $this->postJson('/api/pendaftaran', $this->payloadLama($this->slot(), 'RM-004218', '1990-01-01'))
            ->assertStatus(404)->assertJsonPath('kode', 'PASIEN_TIDAK_DITEMUKAN');
    }

    public function test_pasien_baru_dengan_identitas_yang_sudah_ada_diarahkan_ke_pasien_lama(): void
    {
        $slot = $this->slot();
        $this->postJson('/api/pendaftaran', $this->payloadBaru($slot, [
            'nama_lengkap' => 'alya rahmawati', 'tanggal_lahir' => '1997-05-14', 'nomor_telepon' => '081234567890',
        ]))->assertStatus(409)->assertJsonPath('kode', 'PASIEN_SUDAH_TERDAFTAR');

        $this->assertSame(3, Patient::count());
    }

    public function test_validasi_input_mengembalikan_422_json(): void
    {
        $this->postJson('/api/pendaftaran', ['jenis_pendaftaran' => 'pasien_baru'])
            ->assertStatus(422)->assertJsonValidationErrors(['id_slot', 'persetujuan', 'pasien']);

        $this->postJson('/api/pendaftaran', $this->payloadBaru($this->slot(), ['nomor_telepon' => '12345']))
            ->assertStatus(422)->assertJsonValidationErrors(['pasien.nomor_telepon']);
    }

    public function test_slot_yang_sudah_lewat_ditolak(): void
    {
        $slot = $this->slot();
        \Carbon\Carbon::setTestNow($slot->waktu_selesai->copy()->addMinute());

        $this->postJson('/api/pendaftaran', $this->payloadBaru($slot))
            ->assertStatus(422)->assertJsonPath('kode', 'SLOT_LEWAT');
    }

    public function test_eticket_hanya_bisa_dibuka_dengan_tanggal_lahir_yang_benar(): void
    {
        $kode = $this->postJson('/api/pendaftaran', $this->payloadLama($this->slot()))->json('data.kode_pendaftaran');

        $this->getJson("/api/pendaftaran/{$kode}")->assertStatus(422);
        $this->getJson("/api/pendaftaran/{$kode}?tanggal_lahir=1990-01-01")->assertNotFound();
        $this->getJson("/api/pendaftaran/{$kode}?tanggal_lahir=1997-05-14")
            ->assertOk()
            ->assertJsonPath('data.kode_pendaftaran', $kode)
            ->assertJsonPath('posisi.sebelum_anda', 0);
    }

    public function test_pasien_membatalkan_dan_kuota_kembali(): void
    {
        $slot = $this->slot();
        $kode = $this->postJson('/api/pendaftaran', $this->payloadLama($slot))->json('data.kode_pendaftaran');
        $this->assertSame(0, $slot->fresh()->sisaKuota());

        $this->postJson("/api/pendaftaran/{$kode}/batal", ['tanggal_lahir' => '1997-05-14', 'alasan' => 'Berhalangan'])
            ->assertOk()->assertJsonPath('data.status_pendaftaran.nilai', 'dibatalkan');

        $this->assertSame(1, $slot->fresh()->sisaKuota());
        $this->assertSame('free', $slot->fresh()->status);
    }

    public function test_endpoint_layanan_dan_slot_untuk_alur_wizard(): void
    {
        $layanan = $this->getJson('/api/layanan')->assertOk()->json('data');
        $this->assertCount(3, $layanan);
        $this->assertSame('09:00', $layanan[0]['jam_hari_ini']['mulai']);

        $idLayanan = $layanan[0]['id'];
        $this->getJson("/api/layanan/{$idLayanan}/tanggal")->assertOk()->assertJsonCount(7, 'data')
            ->assertJsonPath('data.0.label', 'Hari ini');

        $dokter = $this->getJson("/api/layanan/{$idLayanan}/dokter?tanggal=2026-12-07")->assertOk()->json('data');
        $this->assertCount(2, $dokter);

        $slot = $this->getJson("/api/jadwal/{$dokter[0]['id_jadwal']}/slot")->assertOk()->json('data');
        $this->assertSame('09:00', $slot[0]['mulai']);
        $this->assertTrue($slot[0]['bisa_dipilih']);
    }
}
