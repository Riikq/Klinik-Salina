<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\{Audit, Bed};
use Illuminate\Http\Request;

class KamarBedController extends Controller
{
    public function index(Request $r)
    {
        $beds = Bed::daftar();
        if ($r->filled('status')) $beds = $beds->where('status', $r->status)->values();
        return $this->successResponse(['bor' => Bed::bor(Bed::daftar()), 'alos' => Bed::alos(), 'bed' => $beds->map(fn ($b) => [
            'id_location' => $b->id_location, 'nama' => $b->nama_lokasi, 'status' => $b->status,
            'pasien' => $b->adm ? ['id_ranap' => $b->adm->id_ranap, 'id_pasien' => $b->adm->id_pasien, 'nama' => $b->adm->nama_lengkap, 'rm' => $b->adm->nomor_rekam_medis, 'masuk' => $b->adm->tanggal_masuk] : null])->values()], 'Peta tempat tidur');
    }

    /** Status Terisi hanya lewat admisi, Dibersihkan hanya lewat pulang/mutasi (state machine ST-1). */
    public function updateStatus(Request $r, int $id)
    {
        $ke = $r->validate(['status_bed' => 'required|in:Kosong,Pemeliharaan'])['status_bed'];
        $b = Bed::daftar()->firstWhere('id_location', $id) ?? abort(404);
        if (!Bed::boleh($b->status, $ke)) {
            Audit::catat('REJECTED', 'lm_bed_status', $id, null, null, ['status' => $b->status], ['status' => $ke], 'Transisi bed ditolak');
            $this->gagal('status_bed', "Transisi {$b->status} → $ke tidak diizinkan.");
        }
        Bed::set($id, $ke);
        Audit::catat('UPDATE', 'lm_bed_status', $id, null, null, ['status' => $b->status], ['status' => $ke]);
        return $this->successResponse(['id_location' => $id, 'status' => $ke], 'Status kamar/bed berhasil diperbarui');
    }
}
