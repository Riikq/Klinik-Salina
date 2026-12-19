<?php

namespace App\Http\Controllers\Publik;

use App\Http\Controllers\Controller;
use App\Models\HealthcareService;
use App\Models\Schedule;
use App\Models\Slot;
use Carbon\Carbon;
use Illuminate\Http\Request;

class LayananController extends Controller
{
    /** Langkah 1: daftar layanan + jam praktik hari ini. */
    public function index()
    {
        $hariIni = now()->toDateString();

        $data = HealthcareService::where('status', 'active')->orderBy('id_healthcare_service')->get()
            ->map(function (HealthcareService $s) use ($hariIni) {
                $q = Schedule::where('id_healthcare_service', $s->id_healthcare_service)
                    ->where('status', 'active')->where('tanggal', $hariIni);
                $mulai = (clone $q)->min('waktu_mulai');
                $selesai = (clone $q)->max('waktu_selesai');

                return [
                    'id' => $s->id_healthcare_service,
                    'nama' => $s->nama_layanan,
                    'kategori' => $s->kategori,
                    'deskripsi' => $s->deskripsi,
                    'kode_antrian' => $s->kode_antrian,
                    'jam_hari_ini' => $mulai ? ['mulai' => substr($mulai, 0, 5), 'selesai' => substr($selesai, 0, 5)] : null,
                ];
            });

        return response()->json(['data' => $data]);
    }

    /** Strip tanggal kunjungan (default 7 hari ke depan) beserta ketersediaannya. */
    public function tanggal(Request $request, HealthcareService $layanan)
    {
        $request->validate(['hari' => ['nullable', 'integer', 'between:1,14']]);
        $hari = (int) $request->input('hari', 7);

        $data = [];
        for ($i = 0; $i < $hari; $i++) {
            $tgl = Carbon::today()->addDays($i);
            $tersedia = Slot::bisaDipesan()
                ->whereHas('jadwal', fn ($q) => $q
                    ->where('id_healthcare_service', $layanan->id_healthcare_service)
                    ->where('tanggal', $tgl->toDateString()))
                ->exists();

            $data[] = [
                'tanggal' => $tgl->toDateString(),
                'hari' => $tgl->locale('id')->isoFormat('ddd'),
                'label' => $i === 0 ? 'Hari ini' : ($tersedia ? 'Tersedia' : 'Penuh'),
                'tersedia' => $tersedia,
            ];
        }

        return response()->json(['data' => $data]);
    }

    /** Langkah 2: dokter yang praktik pada tanggal tertentu. */
    public function dokter(Request $request, HealthcareService $layanan)
    {
        $d = $request->validate(['tanggal' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:today']]);
        $tanggal = $d['tanggal'] ?? now()->toDateString();

        $data = Schedule::query()
            ->with(['practitioner.role', 'location'])
            ->where('id_healthcare_service', $layanan->id_healthcare_service)
            ->where('status', 'active')->where('tanggal', $tanggal)
            ->orderBy('waktu_mulai')->get()
            ->map(function (Schedule $j) {
                $slotTersedia = Slot::bisaDipesan()->where('slot.id_jadwal', $j->id_jadwal)->count();

                return [
                    'id_jadwal' => $j->id_jadwal,
                    'dokter' => [
                        'id' => $j->practitioner->id_practitioner,
                        'nama' => $j->practitioner->nama_lengkap,
                        'spesialisasi' => $j->practitioner->role?->spesialisasi,
                    ],
                    'lokasi' => $j->location->nama_lokasi,
                    'tanggal' => $j->tanggal,
                    'jam_praktik' => ['mulai' => substr($j->waktu_mulai, 0, 5), 'selesai' => substr($j->waktu_selesai, 0, 5)],
                    'jumlah_slot_tersedia' => $slotTersedia,
                    'tersedia' => $slotTersedia > 0,
                ];
            });

        return response()->json(['data' => $data]);
    }

    /** Langkah 2: jam kunjungan pada satu jadwal dokter. */
    public function slot(Schedule $jadwal)
    {
        $data = $jadwal->slots()->orderBy('waktu_mulai')->get()->map(function (Slot $s) use ($jadwal) {
            $sisa = $s->sisaKuota();
            $lewat = $s->waktu_selesai->lte(now());
            $bisa = ! $lewat && $sisa > 0 && $jadwal->status === 'active';

            return [
                'id_slot' => $s->id_slot,
                'mulai' => $s->waktu_mulai->format('H:i'),
                'selesai' => $s->waktu_selesai->format('H:i'),
                'sisa_kuota' => $sisa,
                'bisa_dipilih' => $bisa,
                'keterangan' => $lewat ? 'Sudah lewat' : ($sisa <= 0 ? 'Sudah terisi' : 'Tersedia'),
            ];
        });

        return response()->json(['data' => $data]);
    }
}
