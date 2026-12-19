<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\{Bed, Enum};
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index()
    {
        $igd = DB::table('layanan_igd_triase')->where('status_triase', IgdTriageController::AKTIF)->pluck('kategori_triase')->map(fn ($k) => Enum::logis($k));
        $antrian = DB::table('antrian')->whereDate('tanggal_antrian', today())->pluck('status_antrian')->map(fn ($s) => Enum::logis($s));
        $beds = Bed::daftar();
        return $this->successResponse([
            'igd_aktif' => $igd->count(), 'igd_merah' => $igd->filter(fn ($l) => $l === 'merah')->count(),
            'antrian_aktif' => $antrian->filter(fn ($l) => in_array($l, ['menunggu', 'dipanggil']))->count(), 'antrian_selesai' => $antrian->filter(fn ($l) => $l === 'selesai')->count(),
            'bor' => Bed::bor($beds), 'alos' => Bed::alos(), 'bed' => $beds->countBy('status'), 'total_bed' => $beds->count(),
            'operasi_hari_ini' => DB::table('layanan_ruang_operasi')->whereDate('waktu_mulai', today())->count(),
            'operasi_berlangsung' => DB::table('layanan_ruang_operasi')->where('status_operasi', 'Berlangsung')->count(),
        ], 'Ringkasan operasional');
    }
}
