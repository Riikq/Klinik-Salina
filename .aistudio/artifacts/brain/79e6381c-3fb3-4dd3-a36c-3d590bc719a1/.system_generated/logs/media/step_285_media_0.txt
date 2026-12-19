<?php

namespace App\Services;

use App\Models\Coverage;
use App\Models\Patient;

class PasienService
{
    public function __construct(private NomorService $nomor)
    {
    }

    /** Membuat pasien baru + nomor rekam medis berikutnya (+ coverage BPJS bila ada). Panggil di dalam nomor->serial(). */
    public function buat(array $p): Patient
    {
        $nama = trim(preg_replace('/\s+/', ' ', $p['nama_lengkap']));
        $bagian = explode(' ', $nama, 2);

        $pasien = Patient::create([
            'nomor_rekam_medis' => $this->nomor->rekamMedis(),
            'nik' => $p['nik'] ?? null,
            'nama_depan' => $bagian[0],
            'nama_belakang' => $bagian[1] ?? null,
            'nama_lengkap' => $nama,
            'jenis_kelamin' => $p['jenis_kelamin'],
            'tanggal_lahir' => $p['tanggal_lahir'],
            'nomor_telepon' => $p['nomor_telepon'],
            'email' => $p['email'] ?? null,
            'alamat' => $p['alamat'] ?? null,
            'status' => 'active',
        ]);

        $this->simpanBpjs($pasien, $p['nomor_bpjs'] ?? null);

        return $pasien->refresh();
    }

    /** Memperbarui data pasien; kolom yang tidak dikirim tetap. Nama dipecah ulang bila berubah. */
    public function ubah(Patient $pasien, array $p): Patient
    {
        if (isset($p['nama_lengkap'])) {
            $nama = trim(preg_replace('/\s+/', ' ', $p['nama_lengkap']));
            $bagian = explode(' ', $nama, 2);
            $p['nama_lengkap'] = $nama;
            $p['nama_depan'] = $bagian[0];
            $p['nama_belakang'] = $bagian[1] ?? null;
        }

        $pasien->fill(array_intersect_key($p, array_flip([
            'nama_lengkap', 'nama_depan', 'nama_belakang', 'jenis_kelamin', 'tanggal_lahir', 'nomor_telepon',
            'email', 'alamat', 'nik',
        ])))->save();

        if (! empty($p['nomor_bpjs'])) {
            $this->simpanBpjs($pasien, $p['nomor_bpjs']);
        }

        return $pasien->refresh();
    }

    private function simpanBpjs(Patient $pasien, ?string $nomor): void
    {
        if (! $nomor) {
            return;
        }
        Coverage::updateOrCreate(
            ['id_pasien' => $pasien->id_pasien, 'jenis_coverage' => Coverage::BPJS],
            ['nomor_peserta' => $nomor, 'nama_penjamin' => 'BPJS Kesehatan', 'status' => 'aktif']
        );
    }

    /** Ringkasan identitas yang aman dikirim ke pasien itu sendiri. */
    public function profil(Patient $p): array
    {
        return [
            'id_pasien' => $p->id_pasien,
            'nomor_rekam_medis' => $p->nomor_rekam_medis,
            'nama_lengkap' => $p->nama_lengkap,
            'jenis_kelamin' => $p->jenis_kelamin,
            'tanggal_lahir' => $p->tanggal_lahir,
            'usia' => $p->usia,
            'nik_samar' => $p->nik_samar,
            'bpjs_samar' => $p->bpjs_samar,
            'punya_bpjs' => (bool) $p->nomor_bpjs,
            'nomor_telepon' => $p->nomor_telepon,
            'email' => $p->email,
            'alamat' => $p->alamat,
        ];
    }
}
