<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Relasi yang dibutuhkan: lihat Pendaftaran::RELASI. */
class PendaftaranResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $p = $this->resource;
        $jadwal = $p->jadwal;
        $antrian = $p->antrian;

        return [
            'id_pendaftaran' => $p->id_pendaftaran,
            'kode_pendaftaran' => $p->kode_pendaftaran,
            'jenis_pendaftaran' => $p->jenis_pendaftaran,
            'status_pendaftaran' => $p->status_pendaftaran->toArray(),
            'tanggal_kunjungan' => $p->tanggal_kunjungan,
            'waktu_daftar' => $p->waktu_daftar?->toIso8601String(),
            'waktu_checkin' => $p->waktu_checkin?->toIso8601String(),
            'waktu_batal' => $p->waktu_batal?->toIso8601String(),
            'alasan_batal' => $p->alasan_batal,
            'keluhan' => $p->appointment?->deskripsi,
            'divalidasi_oleh' => $p->pemvalidasi ? [
                'nama_pengguna' => $p->pemvalidasi->nama_pengguna,
                'jabatan' => $p->pemvalidasi->jabatan,
            ] : null,
            'layanan' => [
                'id' => $jadwal->healthcareService->id_healthcare_service,
                'nama' => $jadwal->healthcareService->nama_layanan,
            ],
            'dokter' => ['id' => $jadwal->practitioner->id_practitioner, 'nama' => $jadwal->practitioner->nama_lengkap],
            'lokasi' => $jadwal->location->nama_lokasi,
            'jam_kunjungan' => [
                'mulai' => $p->appointment?->waktu_mulai?->format('H:i'),
                'selesai' => $p->appointment?->waktu_selesai?->format('H:i'),
            ],
            'antrian' => $antrian ? [
                'id_antrian' => $antrian->id_antrian,
                'kode_antrian' => $antrian->kode_antrian,
                'nomor_urut' => $antrian->nomor_urut,
                'status_antrian' => $antrian->status_antrian->toArray(),
            ] : null,
            'pasien' => [
                'id_pasien' => $p->pasien->id_pasien,
                'nomor_rekam_medis' => $p->pasien->nomor_rekam_medis,
                'nama_lengkap' => $p->pasien->nama_lengkap,
                'tanggal_lahir' => $p->pasien->tanggal_lahir,
                'jenis_kelamin' => $p->pasien->jenis_kelamin,
                'nik_samar' => $p->pasien->nik_samar,
                'bpjs_samar' => $p->pasien->bpjs_samar,
                'punya_bpjs' => (bool) $p->pasien->nomor_bpjs,
            ],
            'qr_payload' => $p->kode_pendaftaran,
        ];
    }
}
