<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** FR-AUD-01: pengelolaan hak akses hanya oleh Manager. Hanya baris untuk 4 modul kita yang disentuh. */
class HakAksesController extends Controller
{
    private const IZIN = [
        'igd' => ['igd', 'akses', 'IGD_AKSES', 'Akses IGD & Triase'], 'rawat_jalan' => ['rawat_jalan', 'akses', 'RAJAL_AKSES', 'Akses Rawat Jalan'],
        'rawat_inap' => ['rawat_inap', 'akses', 'RANAP_AKSES', 'Akses Rawat Inap & Bed'], 'ruang_operasi' => ['ruang_operasi', 'akses', 'OK_AKSES', 'Akses Ruang Operasi'],
        'validasi_operasi' => ['ruang_operasi', 'validasi', 'OK_VALIDASI', 'Validasi tindakan Ruang Operasi'],
    ];

    public function index()
    {
        $rows = DB::table('custom_access_permissions')->get()->groupBy('id_users_pegawai');
        $data = DB::table('users_pegawai')->orderBy('nama_pengguna')->get(['id_users_pegawai as id', 'nama_pengguna as nama', 'email', 'jabatan'])->map(function ($p) use ($rows) {
            $p->manager = stripos((string) $p->jabatan, 'manager') !== false;
            $p->izin = [];
            foreach (self::IZIN as $k => [$modul, $jenis]) {
                $p->izin[$k] = $p->manager || collect($rows[$p->id] ?? [])->contains(fn ($r) => strtolower($r->modul) === $modul && ((stripos($r->jenis_akses, 'validasi') !== false) === ($jenis === 'validasi')));
            }
            return $p;
        });
        return $this->successResponse(['pegawai' => $data, 'jenis_izin' => array_keys(self::IZIN)], 'Matriks hak akses');
    }

    public function update(Request $r, int $id)
    {
        if ($id === (int) auth()->id()) $this->gagal('id', 'Hak akses Anda sendiri tidak dapat diubah.');
        $p = DB::table('users_pegawai')->where('id_users_pegawai', $id)->first() ?? abort(404);
        if (stripos((string) $p->jabatan, 'manager') !== false) $this->gagal('id', 'Manager otomatis memiliki seluruh izin.');
        $d = $r->validate(['izin' => 'required|array']);
        $baru = [];
        DB::transaction(function () use ($d, $id, &$baru) {
            DB::table('custom_access_permissions')->where('id_users_pegawai', $id)->whereIn('modul', ['igd', 'rawat_jalan', 'rawat_inap', 'ruang_operasi'])->delete();
            foreach (self::IZIN as $k => [$modul, $jenis, $kode, $nama]) {
                if (!empty($d['izin'][$k])) { DB::table('custom_access_permissions')->insert(['id_users_pegawai' => $id, 'kode_permission' => $kode, 'nama_permission' => $nama, 'modul' => $modul, 'jenis_akses' => $jenis]); $baru[] = $kode; }
            }
        });
        Audit::catat('UPDATE', 'custom_access_permissions', $id, null, null, null, $baru, 'Hak akses diubah oleh manager');
        return $this->successResponse(['id' => $id, 'izin' => $baru], 'Hak akses pegawai diperbarui');
    }

    public function auditLog(Request $r)
    {
        $q = DB::table('audit_log_medis as l')->leftJoin('users_pegawai as u', 'u.id_users_pegawai', '=', 'l.id_users_pegawai')->orderByDesc('l.id_audit_log_medis')->limit(min((int) $r->query('limit', 50), 200));
        if ($r->filled('aktivitas')) $q->where('l.jenis_aktivitas', $r->aktivitas);
        return $this->successResponse($q->get(['l.id_audit_log_medis as id', 'l.waktu_aktivitas', 'u.nama_pengguna', 'l.jenis_aktivitas', 'l.nama_tabel', 'l.id_record', 'l.keterangan']), 'Audit log aktivitas');
    }
}
