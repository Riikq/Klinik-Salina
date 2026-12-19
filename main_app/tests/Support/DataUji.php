<?php

namespace Tests\Support;

use App\Models\Coverage;
use App\Models\HealthcareService;
use App\Models\Location;
use App\Models\Organization;
use App\Models\Patient;
use App\Models\Practitioner;
use App\Models\PractitionerRole;
use App\Models\Schedule;
use App\Models\UserPegawai;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

/** Data contoh KHUSUS pengujian otomatis (database uji sementara). Tidak dipakai saat deploy. */
class DataUji
{
    public const SANDI = 'sandi-uji-12345';

    public static function isi(): void
    {
        $org = Organization::create(['nama_organisasi' => 'Klinik Uji', 'status' => 'active']);
        $lok = [];
        foreach (['Ruang 1', 'Ruang 2', 'Ruang 3'] as $n) {
            $lok[$n] = Location::create(['nama_lokasi' => $n, 'status' => 'active', 'id_organization' => $org->id_organization]);
        }
        $poli = [];
        foreach ([['Poli umum', 'Ruang 1'], ['Poli gigi', 'Ruang 2'], ['Kesehatan ibu & anak', 'Ruang 3']] as [$nama, $ruang]) {
            $poli[$nama] = HealthcareService::create([
                'id_organization' => $org->id_organization, 'id_location' => $lok[$ruang]->id_location,
                'nama_layanan' => $nama, 'kategori' => 'Rawat jalan', 'deskripsi' => "Layanan $nama", 'status' => 'active',
            ]);
        }
        $jadwal = [
            ['dr. Dini Rahayu', 'Poli umum', 'Ruang 1', '09:00', '12:00'],
            ['dr. Bagas Prakoso', 'Poli umum', 'Ruang 1', '13:00', '16:00'],
            ['drg. Maya Santoso', 'Poli gigi', 'Ruang 2', '08:00', '12:00'],
            ['dr. Sinta Maharani', 'Kesehatan ibu & anak', 'Ruang 3', '08:00', '12:00'],
        ];
        foreach ($jadwal as [$dokter, $nama, $ruang, $mulai, $selesai]) {
            $d = Practitioner::create(['nama_lengkap' => $dokter, 'nama_depan' => $dokter, 'status' => 'active']);
            PractitionerRole::create(['id_practitioner' => $d->id_practitioner, 'id_organization' => $org->id_organization,
                'id_location' => $lok[$ruang]->id_location, 'spesialisasi' => 'Dokter', 'status' => 'active']);
            // Satu minggu contoh jadwal; generator meneruskan polanya.
            for ($i = 0; $i < 7; $i++) {
                Schedule::create([
                    'id_practitioner' => $d->id_practitioner, 'id_location' => $lok[$ruang]->id_location,
                    'id_healthcare_service' => $poli[$nama]->id_healthcare_service,
                    'tanggal' => now()->startOfDay()->addDays($i)->toDateString(),
                    'waktu_mulai' => $mulai.':00', 'waktu_selesai' => $selesai.':00', 'status' => 'active',
                ]);
            }
        }
        Artisan::call('salina:generate-jadwal', ['--hari' => 14]);

        $pasien = [
            ['RM-004218', 'Alya', 'Rahmawati', 'perempuan', '1997-05-14', '081234567890', '3273051405970218', '0001234567218'],
            ['RM-003102', 'Budi', 'Santoso', 'laki-laki', '1985-02-10', '081300000102', null, null],
            ['RM-002187', 'Siti', 'Nurhayati', 'perempuan', '1990-08-21', '081300000187', null, '0002345678901'],
        ];
        foreach ($pasien as [$rm, $depan, $belakang, $jk, $lahir, $telp, $nik, $bpjs]) {
            $p = Patient::create([
                'nomor_rekam_medis' => $rm, 'nik' => $nik, 'nama_depan' => $depan, 'nama_belakang' => $belakang,
                'nama_lengkap' => "$depan $belakang", 'jenis_kelamin' => $jk, 'tanggal_lahir' => $lahir,
                'nomor_telepon' => $telp, 'alamat' => 'Jl. Uji 1', 'status' => 'active',
            ]);
            if ($bpjs) {
                Coverage::create(['id_pasien' => $p->id_pasien, 'nomor_peserta' => $bpjs, 'nama_penjamin' => 'BPJS Kesehatan',
                    'jenis_coverage' => Coverage::BPJS, 'status' => 'aktif']);
            }
        }

        UserPegawai::create(['nama_pengguna' => 'nadia', 'password_hash' => Hash::make(self::SANDI),
            'email' => 'nadia@uji.test', 'jabatan' => 'resepsionis', 'status_akun' => 'aktif']);
    }
}
