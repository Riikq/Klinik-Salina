<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Relasi yang dibutuhkan: lihat Antrian::RELASI. */
class AntrianResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $a = $this->resource;
        $p = $a->pendaftaran;

        return [
            'id_antrian' => $a->id_antrian,
            'kode_antrian' => $a->kode_antrian,
            'nomor_urut' => $a->nomor_urut,
            'tanggal_antrian' => $a->tanggal_antrian,
            'status_antrian' => $a->status_antrian->toArray(),
            'dilewati' => $a->status_antrian === \App\Support\StatusAntrian::Dilewati,
            'id_pendaftaran' => $p->id_pendaftaran,
            'kode_pendaftaran' => $p->kode_pendaftaran,
            'status_pendaftaran' => $p->status_pendaftaran->toArray(),
            'waktu_checkin' => $p->waktu_checkin?->toIso8601String(),
            'pasien' => [
                'id_pasien' => $p->pasien->id_pasien,
                'nama_lengkap' => $p->pasien->nama_lengkap,
                'nomor_rekam_medis' => $p->pasien->nomor_rekam_medis,
                'punya_bpjs' => (bool) $p->pasien->nomor_bpjs,
            ],
            'layanan' => [
                'id' => $a->jadwal->healthcareService->id_healthcare_service,
                'nama' => $a->jadwal->healthcareService->nama_layanan,
            ],
            'dokter' => $a->jadwal->practitioner->nama_lengkap,
            'tanggal_kunjungan' => $p->tanggal_kunjungan,
            'lokasi' => $a->jadwal->location->nama_lokasi,
            'jam_kunjungan' => [
                'mulai' => $p->appointment?->waktu_mulai?->format('H:i'),
                'selesai' => $p->appointment?->waktu_selesai?->format('H:i'),
            ],
        ];
    }
}
