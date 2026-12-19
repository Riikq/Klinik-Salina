<?php

namespace App\Http\Controllers\Resepsionis;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Schedule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class JadwalController extends Controller
{
    /** "Jadwal dokter" pada satu tanggal, beserta pemakaian kuota. */
    public function __invoke(Request $request)
    {
        $d = $request->validate(['tanggal' => ['nullable', 'date_format:Y-m-d']]);
        $tanggal = $d['tanggal'] ?? now()->toDateString();

        $jadwal = Schedule::with(['practitioner', 'healthcareService', 'location'])
            ->withCount(['slots', 'slots as slots_buka_count' => fn ($q) => $q->whereNotIn('status', ['busy-unavailable', 'entered-in-error'])])
            ->where('tanggal', $tanggal)->orderBy('waktu_mulai')->get();

        $terpakai = DB::table('appointment')
            ->join('slot', 'slot.id_slot', '=', 'appointment.id_slot')
            ->whereIn('slot.id_jadwal', $jadwal->pluck('id_jadwal'))
            ->whereIn('appointment.status', Appointment::AKTIF)
            ->groupBy('slot.id_jadwal')
            ->select('slot.id_jadwal', DB::raw('count(*) as jumlah'))
            ->pluck('jumlah', 'id_jadwal');

        return response()->json(['data' => [
            'tanggal' => $tanggal,
            'jadwal' => $jadwal->map(fn (Schedule $j) => [
                'id_jadwal' => $j->id_jadwal,
                'dokter' => $j->practitioner->nama_lengkap,
                'id_layanan' => $j->healthcareService->id_healthcare_service,
                'layanan' => $j->healthcareService->nama_layanan,
                'kode_antrian' => $j->healthcareService->kode_antrian,
                'lokasi' => $j->location->nama_lokasi,
                'jam_praktik' => ['mulai' => substr($j->waktu_mulai, 0, 5), 'selesai' => substr($j->waktu_selesai, 0, 5)],
                'status' => $j->status,
                'jumlah_slot' => $j->slots_count,
                'kuota_total' => (int) $j->slots_buka_count,
                'kuota_terpakai' => (int) ($terpakai[$j->id_jadwal] ?? 0),
            ])->values(),
        ]]);
    }

    /** "Rincian sesi": kuota tiap jam kunjungan + siapa saja yang mendaftar. */
    public function slot(Schedule $jadwal)
    {
        $slot = $jadwal->slots()->orderBy('waktu_mulai')->get();

        $pendaftar = DB::table('appointment')
            ->join('pendaftaran', 'pendaftaran.id_appointment', '=', 'appointment.id_appointment')
            ->join('patient', 'patient.id_pasien', '=', 'pendaftaran.id_pasien')
            ->leftJoin('antrian', 'antrian.id_pendaftaran', '=', 'pendaftaran.id_pendaftaran')
            ->whereIn('appointment.id_slot', $slot->pluck('id_slot'))
            ->whereIn('appointment.status', Appointment::AKTIF)
            ->orderBy('pendaftaran.id_pendaftaran')
            ->get(['appointment.id_slot', 'patient.nama_depan', 'antrian.kode_antrian'])
            ->groupBy('id_slot');

        return response()->json(['data' => $slot->map(function ($s) use ($pendaftar) {
            $daftar = $pendaftar[$s->id_slot] ?? collect();

            return [
                'id_slot' => $s->id_slot,
                'mulai' => $s->waktu_mulai->format('H:i'),
                'selesai' => $s->waktu_selesai->format('H:i'),
                'kuota' => 1,
                'terpakai' => $daftar->count(),
                'status' => $s->status,
                'pendaftar' => $daftar->map(fn ($r) => trim($r->nama_depan.' · '.$r->kode_antrian, ' ·'))->values(),
            ];
        })->values()]);
    }
}
