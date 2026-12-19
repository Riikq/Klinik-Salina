<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;

/** Titik baca untuk Kelompok 8 (Rekam Medis): riwayat pelayanan medis per nomor rekam medis (FR-PM-02/INT-02). */
class PelayananMedisController extends Controller
{
    public function riwayat(string $noRm)
    {
        $p = DB::table('patient')->where('nomor_rekam_medis', $noRm)->first(['id_pasien', 'nomor_rekam_medis', 'nama_lengkap']) ?? abort(404, 'Pasien tidak ditemukan');
        $enc = DB::table('encounter')->where('id_pasien', $p->id_pasien)->orderByDesc('waktu_mulai')->limit(100)->get(['id_encounter', 'jenis_encounter', 'status', 'waktu_mulai', 'waktu_selesai', 'alasan_kunjungan']);
        $ids = $enc->pluck('id_encounter');
        return $this->successResponse([
            'pasien' => $p, 'kunjungan' => $enc,
            'diagnosis' => DB::table('condition_record')->whereIn('id_encounter', $ids)->get(['id_encounter', 'kode_diagnosis', 'nama_diagnosis', 'status_verifikasi', 'tanggal_diagnosis']),
            'igd' => DB::table('layanan_igd_triase')->whereIn('id_encounter', $ids)->get(['id_encounter', 'waktu_triase', 'kategori_triase', 'status_triase']),
            'rawat_inap' => DB::table('layanan_rawat_inap')->whereIn('id_encounter', $ids)->get(['id_encounter', 'tanggal_masuk', 'tanggal_keluar', 'status_rawat_inap']),
            'cppt' => DB::table('cppt_entri')->whereIn('id_encounter', $ids)->orderByDesc('tanggal_pencatatan')->get(),
        ], 'Riwayat pelayanan medis pasien');
    }
}
