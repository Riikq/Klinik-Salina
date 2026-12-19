<?php

namespace App\Http\Controllers\Pasien;

use App\Http\Controllers\Controller;
use App\Http\Resources\PendaftaranResource;
use App\Models\Pendaftaran;
use App\Models\Task;
use App\Services\AntrianService;
use App\Services\PasienService;
use App\Services\PendaftaranService;
use App\Support\StatusAntrian;
use App\Support\StatusPendaftaran;
use Illuminate\Http\Request;

/** Layar "Ruang Pasien": dashboard, riwayat kunjungan, detail kunjungan, profil. */
class PortalController extends Controller
{
    public function __construct(
        private PasienService $pasienService,
        private AntrianService $antrian,
        private PendaftaranService $pendaftaranService,
    ) {
    }

    /** Dashboard: antrian aktif + ringkasan riwayat + kunjungan sebelumnya. */
    public function beranda(Request $request)
    {
        $pasien = $request->user();
        $hariIni = now()->toDateString();

        $aktif = Pendaftaran::with(Pendaftaran::RELASI)
            ->where('id_pasien', $pasien->id_pasien)
            ->where('tanggal_kunjungan', '>=', $hariIni)
            ->whereIn('status_pendaftaran', [StatusPendaftaran::BelumValidasi->value, StatusPendaftaran::Tervalidasi->value])
            ->whereHas('antrian', fn ($q) => $q->whereIn('status_antrian', StatusAntrian::berjalan()))
            ->orderBy('tanggal_kunjungan')->orderBy('id_pendaftaran')
            ->first();

        $hitung = Pendaftaran::where('id_pasien', $pasien->id_pasien)
            ->selectRaw('status_pendaftaran as status, count(*) as jumlah, max(tanggal_kunjungan) as terakhir')
            ->groupBy('status_pendaftaran')->get()->keyBy('status');

        $sebelumnya = Pendaftaran::with(Pendaftaran::RELASI)
            ->where('id_pasien', $pasien->id_pasien)
            ->when($aktif, fn ($q) => $q->where('id_pendaftaran', '!=', $aktif->id_pendaftaran))
            ->orderByDesc('tanggal_kunjungan')->orderByDesc('id_pendaftaran')
            ->limit(5)->get();

        return response()->json(['data' => [
            'pasien' => $this->pasienService->profil($pasien),
            'diperbarui' => now()->toIso8601String(),
            'aktif' => $aktif ? (new PendaftaranResource($aktif))->resolve() : null,
            'posisi' => $aktif?->antrian ? $this->antrian->infoPoli($aktif->antrian->load('jadwal')) : null,
            'ringkasan' => [
                'selesai' => (int) ($hitung['selesai']->jumlah ?? 0),
                'dibatalkan' => (int) ($hitung['dibatalkan']->jumlah ?? 0),
                'terakhir_berkunjung' => $hitung['selesai']->terakhir ?? null,
            ],
            'sebelumnya' => PendaftaranResource::collection($sebelumnya)->resolve(),
        ]]);
    }

    /** Riwayat kunjungan lengkap (disaring di sisi browser: poli, status, bulan). */
    public function kunjungan(Request $request)
    {
        $pasien = $request->user();

        $semua = Pendaftaran::with(Pendaftaran::RELASI)
            ->where('id_pasien', $pasien->id_pasien)
            ->orderByDesc('tanggal_kunjungan')->orderByDesc('id_pendaftaran')
            ->limit(200)->get();

        $nilai = fn (Pendaftaran $p) => $p->antrian?->status_antrian?->api() ?? 'menunggu';
        $aktif = $semua->filter(fn ($p) => in_array($nilai($p), ['menunggu', 'dipanggil', 'sedang_diperiksa'], true)
            && $p->status_pendaftaran !== StatusPendaftaran::Dibatalkan);

        return response()->json([
            'data' => PendaftaranResource::collection($semua)->resolve(),
            'ringkasan' => [
                'total' => $semua->count(),
                'aktif' => $aktif->count(),
                'aktif_ket' => $aktif->isNotEmpty() ? $aktif->first()->antrian->status_antrian->label().' · '.$aktif->first()->jadwal->healthcareService->nama_layanan : null,
                'selesai' => $semua->filter(fn ($p) => $nilai($p) === 'selesai')->count(),
                'dibatalkan' => $semua->filter(fn ($p) => $nilai($p) === 'dibatalkan')->count(),
                'dari' => $semua->min('tanggal_kunjungan'),
                'sampai' => $semua->max('tanggal_kunjungan'),
            ],
        ]);
    }

    /** Detail + perjalanan kunjungan (riwayat perubahan status antrian). */
    public function detail(Request $request, string $kode)
    {
        $p = $this->milikPasien($request, $kode);
        $antrian = $p->antrian;

        return (new PendaftaranResource($p))->additional([
            'posisi' => $antrian && ! $antrian->status_antrian->final() ? $this->antrian->infoPoli($antrian->load('jadwal')) : null,
            'riwayat_antrian' => $antrian
                ? $antrian->riwayat()->orderBy('waktu_perubahan')->orderBy('id_riwayat')->get()->map(fn ($r) => [
                    'status' => StatusAntrian::from($r->status)->toArray(),
                    'waktu' => $r->waktu_perubahan,
                ])->values()
                : [],
            'diperbarui' => now()->toIso8601String(),
        ]);
    }

    public function batal(Request $request, string $kode)
    {
        $request->validate(['alasan' => ['nullable', 'string', 'max:255']]);
        $p = $this->milikPasien($request, $kode);

        return (new PendaftaranResource($this->pendaftaranService->batalkanOlehPasien($p, $request->input('alasan'))))
            ->additional(['message' => 'Pendaftaran dibatalkan.']);
    }

    /** Profil -> "Ajukan perubahan". Disimpan untuk diverifikasi petugas. */
    public function ajukanPerubahan(Request $request)
    {
        $d = $request->validate(['pesan' => ['required', 'string', 'min:5', 'max:1000']]);

        Task::create([
            'id_pasien' => $request->user()->id_pasien,
            'nama_tugas' => Task::PERUBAHAN_DATA,
            'deskripsi' => trim($d['pesan']),
            'status' => 'requested',
            'prioritas' => 'routine',
            'tanggal_mulai' => now(),
            'created_at' => now(),
        ]);

        return response()->json(['message' => 'Pengajuan perubahan data berhasil dicatat dan akan diverifikasi petugas.'], 201);
    }

    private function milikPasien(Request $request, string $kode): Pendaftaran
    {
        return Pendaftaran::with(Pendaftaran::RELASI)
            ->where('kode_pendaftaran', $kode)
            ->where('id_pasien', $request->user()->id_pasien)
            ->firstOrFail();
    }
}
