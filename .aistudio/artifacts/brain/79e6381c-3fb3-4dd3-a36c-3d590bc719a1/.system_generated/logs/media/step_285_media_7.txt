<?php

namespace App\Http\Controllers\Resepsionis;

use App\Http\Controllers\Controller;
use App\Models\Antrian;
use App\Models\HealthcareService;
use App\Support\StatusAntrian;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    /** "Operasional hari ini": ringkasan status + kondisi per poli. */
    public function __invoke(Request $request)
    {
        $d = $request->validate(['tanggal' => ['nullable', 'date_format:Y-m-d']]);
        $tanggal = $d['tanggal'] ?? now()->toDateString();

        $kosong = array_fill_keys(StatusAntrian::nilaiApi(), 0);

        $baris = DB::table('antrian')
            ->join('schedule', 'schedule.id_jadwal', '=', 'antrian.id_jadwal')
            ->where('antrian.tanggal_antrian', $tanggal)
            ->groupBy('schedule.id_healthcare_service', 'antrian.status_antrian')
            ->select('schedule.id_healthcare_service as id_layanan', 'antrian.status_antrian as status', DB::raw('count(*) as jumlah'))
            ->get();

        $aktif = Antrian::query()
            ->with('jadwal')
            ->where('tanggal_antrian', $tanggal)
            ->whereIn('status_antrian', [StatusAntrian::Dipanggil->value, StatusAntrian::Dilayani->value])
            ->orderBy('nomor_urut')->get();

        $ringkasan = $kosong;
        $perPoli = [];
        foreach (HealthcareService::where('status', 'active')->orderBy('id_healthcare_service')->get() as $s) {
            $perPoli[$s->id_healthcare_service] = [
                'id_layanan' => $s->id_healthcare_service,
                'nama' => $s->nama_layanan,
                'kode_antrian' => $s->kode_antrian,
                'total' => 0,
                'per_status' => $kosong,
                'dipanggil' => [],
                'sedang_diperiksa' => [],
            ];
        }

        foreach ($baris as $r) {
            $kunci = StatusAntrian::from($r->status)->api();
            $ringkasan[$kunci] += (int) $r->jumlah;
            if (isset($perPoli[$r->id_layanan])) {
                $perPoli[$r->id_layanan]['per_status'][$kunci] += (int) $r->jumlah;
                $perPoli[$r->id_layanan]['total'] += (int) $r->jumlah;
            }
        }
        foreach ($aktif as $a) {
            $id = $a->jadwal->id_healthcare_service;
            if (isset($perPoli[$id])) {
                $kunci = $a->status_antrian === StatusAntrian::Dipanggil ? 'dipanggil' : 'sedang_diperiksa';
                $perPoli[$id][$kunci][] = $a->kode_antrian;
            }
        }

        return response()->json(['data' => [
            'tanggal' => $tanggal,
            'diperbarui' => now()->toIso8601String(),
            'ringkasan' => ['total' => array_sum($ringkasan)] + $ringkasan,
            'per_poli' => array_values($perPoli),
        ]]);
    }
}
