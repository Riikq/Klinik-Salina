<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\Bed;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Data rujukan (milik kelompok lain) yang dibaca untuk mengisi form. */
class ReferensiController extends Controller
{
    public function pasien(Request $r)
    {
        $q = DB::table('patient')->select('id_pasien', 'nomor_rekam_medis', 'nama_lengkap', 'jenis_kelamin', 'tanggal_lahir')->orderBy('nama_lengkap')->limit(30);
        if ($r->filled('q')) $q->where(fn ($w) => $w->where('nama_lengkap', 'like', '%' . $r->q . '%')->orWhere('nomor_rekam_medis', 'like', '%' . $r->q . '%'));
        return $this->successResponse($q->get(), 'Daftar pasien');
    }
    public function practitioner() { return $this->successResponse(DB::table('practitioner')->orderBy('nama_lengkap')->get(['id_practitioner', 'nama_lengkap']), 'Daftar dokter/tenaga kesehatan'); }
    public function obat() { return $this->successResponse(DB::table('medication')->orderBy('nama_obat')->get(['id_medication', 'nama_obat', 'kekuatan_obat', 'bentuk_obat']), 'Daftar obat'); }
    public function lokasi(Request $r)
    {
        $jenis = in_array($r->query('jenis'), ['bed', 'operasi', 'igd']) ? $r->query('jenis') : 'operasi';
        return $this->successResponse(Bed::lokasi($jenis)->map(fn ($l) => ['id_location' => $l->id_location, 'nama_lokasi' => $l->nama_lokasi])->values(), 'Daftar lokasi');
    }
}
