<?php

namespace Tests\Feature;

use App\Models\Slot;
use App\Models\UserPegawai;
use Carbon\Carbon;
use Tests\Support\DataUji;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

abstract class SalinaTestCase extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Senin 7 Des 2026 pukul 08.00: semua jadwal hari ini masih ke depan.
        Carbon::setTestNow(Carbon::create(2026, 12, 7, 8, 0, 0));
        DataUji::isi(); // data contoh khusus pengujian
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    protected function slot(string $layanan = 'Poli umum', int $ke = 0): Slot
    {
        return Slot::bisaDipesan()
            ->whereHas('jadwal.healthcareService', fn ($q) => $q->where('nama_layanan', $layanan))
            ->whereHas('jadwal', fn ($q) => $q->where('tanggal', '2026-12-07'))
            ->orderBy('slot.waktu_mulai')->skip($ke)->firstOrFail();
    }

    protected function payloadBaru(Slot $slot, array $pasien = []): array
    {
        return [
            'id_slot' => $slot->id_slot,
            'jenis_pendaftaran' => 'pasien_baru',
            'persetujuan' => true,
            'pasien' => $pasien + [
                'nama_lengkap' => 'Rina Wulandari',
                'tanggal_lahir' => '1995-03-02',
                'jenis_kelamin' => 'perempuan',
                'nomor_telepon' => '0812 3456 7001',
                'alamat' => 'Jl. Mawar No. 3, Bandung',
            ],
        ];
    }

    protected function payloadLama(Slot $slot, string $rm = 'RM-004218', string $lahir = '1997-05-14'): array
    {
        return [
            'id_slot' => $slot->id_slot,
            'jenis_pendaftaran' => 'pasien_lama',
            'persetujuan' => true,
            'pasien' => ['nomor_rekam_medis' => $rm, 'tanggal_lahir' => $lahir],
        ];
    }

    /** Pegawai berjabatan biasa: hanya boleh sesuai baris custom_access_permissions. */
    protected function loginTerbatas(string ...$kode): UserPegawai
    {
        $u = UserPegawai::create(['nama_pengguna' => 'perawat', 'password_hash' => 'x', 'jabatan' => 'perawat', 'status_akun' => 'aktif']);
        foreach ($kode as $k) {
            \App\Models\CustomAccessPermission::create(['id_users_pegawai' => $u->id_users_pegawai, 'kode_permission' => $k]);
        }
        Sanctum::actingAs($u);

        return $u;
    }

    protected function loginResepsionis(): UserPegawai
    {
        $user = UserPegawai::where('nama_pengguna', 'nadia')->firstOrFail();
        Sanctum::actingAs($user);

        return $user;
    }
}
