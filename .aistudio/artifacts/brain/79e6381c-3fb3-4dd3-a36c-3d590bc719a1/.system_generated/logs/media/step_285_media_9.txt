<?php

namespace App\Http\Controllers\Publik;

use App\Http\Controllers\Controller;
use App\Http\Requests\DaftarRequest;
use App\Http\Resources\PendaftaranResource;
use App\Models\Pendaftaran;
use App\Services\AntrianService;
use App\Services\PendaftaranService;
use Illuminate\Http\Request;

class PendaftaranController extends Controller
{
    public function __construct(private PendaftaranService $service, private AntrianService $antrian)
    {
    }

    /** Langkah 4: "Daftar Sekarang" -> e-ticket. */
    public function store(DaftarRequest $request)
    {
        $pendaftaran = $this->service->daftar($request->validated());

        return (new PendaftaranResource($pendaftaran))
            ->additional(['message' => 'Pendaftaran berhasil. Nomor antrian Anda telah terbit.'])
            ->response()->setStatusCode(201);
    }

    /** Langkah 3 (pasien lama): cek nomor rekam medis + tanggal lahir sebelum lanjut ke konfirmasi. */
    public function verifikasiPasien(Request $request)
    {
        $d = $request->validate([
            'nomor_rekam_medis' => ['required', 'string', 'max:50'],
            'tanggal_lahir' => ['required', 'date_format:Y-m-d', 'before:today'],
        ]);

        $p = $this->service->cariPasienLama($d['nomor_rekam_medis'], $d['tanggal_lahir']);

        return response()->json(['data' => [
            'nomor_rekam_medis' => $p->nomor_rekam_medis,
            'nama_lengkap' => $p->nama_lengkap,
            'jenis_kelamin' => $p->jenis_kelamin,
            'tanggal_lahir' => $p->tanggal_lahir,
            'usia' => $p->usia,
            'nomor_telepon_samar' => $p->nomor_telepon_samar,
            'nik_samar' => $p->nik_samar,
            'bpjs_samar' => $p->bpjs_samar,
        ]]);
    }

    /** E-ticket / antrian aktif. Dilindungi tanggal lahir pasien. */
    public function show(Request $request, string $kode)
    {
        $pendaftaran = $this->cari($request, $kode);

        return (new PendaftaranResource($pendaftaran))
            ->additional(['posisi' => $pendaftaran->antrian ? $this->antrian->infoPoli($pendaftaran->antrian->load('jadwal')) : null]);
    }

    public function batal(Request $request, string $kode)
    {
        $request->validate(['alasan' => ['nullable', 'string', 'max:255']]);
        $pendaftaran = $this->cari($request, $kode);
        $pendaftaran = $this->service->batalkanOlehPasien($pendaftaran, $request->input('alasan'));

        return (new PendaftaranResource($pendaftaran))->additional(['message' => 'Pendaftaran dibatalkan.']);
    }

    private function cari(Request $request, string $kode): Pendaftaran
    {
        $d = $request->validate(['tanggal_lahir' => ['required', 'date_format:Y-m-d']]);

        return Pendaftaran::with(Pendaftaran::RELASI)
            ->where('kode_pendaftaran', $kode)
            ->whereHas('pasien', fn ($q) => $q->where('tanggal_lahir', $d['tanggal_lahir']))
            ->firstOrFail();
    }
}
