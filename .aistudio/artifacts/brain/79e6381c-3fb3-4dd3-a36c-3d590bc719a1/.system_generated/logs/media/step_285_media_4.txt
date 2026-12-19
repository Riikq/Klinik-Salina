<?php

namespace App\Http\Controllers\Resepsionis;

use App\Http\Controllers\Controller;
use App\Http\Resources\PendaftaranResource;
use App\Models\Pendaftaran;
use App\Services\PendaftaranService;
use Illuminate\Http\Request;

class ValidasiController extends Controller
{
    public function __construct(private PendaftaranService $service)
    {
    }

    /** "Temukan pendaftaran": kode pendaftaran, NIK, atau no. RM (pencocokan persis). */
    public function cari(Request $request)
    {
        $d = $request->validate([
            'q' => ['required', 'string', 'max:50'],
            'tanggal' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $hasil = Pendaftaran::with(Pendaftaran::RELASI)
            ->where('tanggal_kunjungan', $d['tanggal'] ?? now()->toDateString())
            ->where(function ($q) use ($d) {
                $q->where('kode_pendaftaran', $d['q'])
                    ->orWhereHas('pasien', fn ($s) => $s->where('nik', $d['q'])->orWhere('nomor_rekam_medis', $d['q']));
            })
            ->orderBy('id_pendaftaran')->get();

        return PendaftaranResource::collection($hasil)
            ->additional(['jumlah' => $hasil->count()]);
    }

    /** "Pemeriksaan petugas" -> status Tervalidasi + catatan check-in. */
    public function validasi(Request $request, Pendaftaran $pendaftaran)
    {
        $d = $request->validate([
            'identitas_sesuai' => ['required', 'accepted'],
            'kunjungan_sesuai' => ['required', 'accepted'],
            'bpjs_aktif' => ['nullable', 'boolean'],
        ]);

        // bpjs_aktif hanya dikirim bila petugas sudah memeriksa kartu BPJS.
        $cek = isset($d['bpjs_aktif']) ? ['bpjs_aktif' => (bool) $d['bpjs_aktif']] : [];

        $hasil = $this->service->validasi($pendaftaran, $request->user(), $cek);

        return (new PendaftaranResource($hasil))
            ->additional(['message' => 'Pendaftaran tervalidasi. Status antrian tetap sama sampai pasien dipanggil.']);
    }
}
