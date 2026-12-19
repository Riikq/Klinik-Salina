<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\{Audit, Integrasi, Jadwal};
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RuangOperasiController extends Controller
{
    private function q()
    {
        return DB::table('layanan_ruang_operasi as o')
            ->join('procedure_record as pc', 'pc.id_procedure', '=', 'o.id_procedure')->join('patient as p', 'p.id_pasien', '=', 'pc.id_pasien')
            ->leftJoin('location as l', 'l.id_location', '=', 'o.id_location')->leftJoin('practitioner as d', 'd.id_practitioner', '=', 'o.id_practitioner')
            ->leftJoin('lm_surgical_checklist as c', 'c.id_layanan_ruang_operasi', '=', 'o.id_layanan_ruang_operasi')
            ->select('o.id_layanan_ruang_operasi as id', 'o.id_procedure', 'o.id_location', 'l.nama_lokasi as ruang', 'p.id_pasien', 'p.nama_lengkap as pasien', 'p.nomor_rekam_medis as rm',
                'o.waktu_mulai', 'o.waktu_selesai', 'o.jenis_operasi', 'o.status_operasi', 'd.nama_lengkap as dokter_bedah', 'o.catatan', 'c.verified as surgical_safety_verified');
    }
    private function op(int $id) { return $this->q()->where('o.id_layanan_ruang_operasi', $id)->first() ?? abort(404); }

    private function bentrok(int $ruang, Carbon $a, Carbon $b, int $bedah, ?int $kecuali = null)
    {
        $q = DB::table('layanan_ruang_operasi as o')->whereNotIn('o.status_operasi', ['Selesai', 'Dibatalkan'])->where('o.waktu_mulai', '<', $b)->where('o.waktu_selesai', '>', $a)
            ->where(fn ($w) => $w->where('o.id_location', $ruang)->orWhere('o.id_practitioner', $bedah));
        if ($kecuali) $q->where('o.id_layanan_ruang_operasi', '!=', $kecuali);
        $x = $q->first();
        return ($x && Jadwal::beririsan($a->timestamp, $b->timestamp, strtotime($x->waktu_mulai), strtotime($x->waktu_selesai))) ? $x : null;
    }
    private function pesanBentrok($x): string { return 'Bentrok dengan jadwal ' . substr($x->waktu_mulai, 11, 5) . '–' . substr($x->waktu_selesai, 11, 5) . ' (ruang atau dokter yang sama).'; }

    public function index(Request $r)
    {
        $q = $this->q()->orderBy('o.waktu_mulai', 'desc')->limit(100);
        if ($r->filled('tanggal')) $q->whereDate('o.waktu_mulai', $r->tanggal);
        if ($r->filled('status_operasi')) $q->where('o.status_operasi', $r->status_operasi);
        return $this->successResponse($q->get(), 'Daftar jadwal ruang operasi');
    }

    public function show(int $id) { return $this->successResponse($this->op($id), 'Detail jadwal operasi'); }

    public function cek(Request $r)
    {
        $v = $r->validate(['id_location' => 'required|integer', 'waktu_mulai' => 'required|date', 'waktu_selesai' => 'required|date|after:waktu_mulai', 'dokter_bedah' => 'nullable|integer', 'kecuali' => 'nullable|integer']);
        $x = $this->bentrok((int) $v['id_location'], Carbon::parse($v['waktu_mulai']), Carbon::parse($v['waktu_selesai']), (int) ($v['dokter_bedah'] ?? 0), $v['kecuali'] ?? null);
        return $this->successResponse(['bentrok' => (bool) $x, 'pesan' => $x ? $this->pesanBentrok($x) : 'Jadwal tersedia.'], 'Hasil pengecekan jadwal');
    }

    public function store(Request $r)
    {
        $d = $r->validate([
            'id_pasien' => 'required|exists:patient,id_pasien', 'id_location' => 'required|exists:location,id_location', 'waktu_mulai' => 'required|date', 'waktu_selesai' => 'required|date|after:waktu_mulai',
            'jenis_operasi' => 'required|string', 'dokter_bedah' => 'required|exists:practitioner,id_practitioner', 'dokter_anestesi' => 'nullable|exists:practitioner,id_practitioner',
        ], ['waktu_selesai.after' => 'Waktu selesai harus setelah waktu mulai.']);
        $a = Carbon::parse($d['waktu_mulai']); $b = Carbon::parse($d['waktu_selesai']);
        if ($x = $this->bentrok((int) $d['id_location'], $a, $b, (int) $d['dokter_bedah'])) {
            Audit::catat('REJECTED', 'layanan_ruang_operasi', $x->id_layanan_ruang_operasi, (int) $d['id_pasien'], null, null, null, 'Jadwal operasi bentrok');
            return $this->errorResponse('Penjadwalan ditolak: ' . $this->pesanBentrok($x), null, 409);
        }
        $id = DB::transaction(function () use ($d, $a, $b) {
            $enc = DB::table('encounter')->where('id_pasien', $d['id_pasien'])->where('status', config('salina.encounter.status.aktif'))->orderByDesc('waktu_mulai')->value('id_encounter')
                ?? $this->encBuat((int) $d['id_pasien'], 'operasi', (int) $d['id_location'], $d['jenis_operasi']);
            $proc = DB::table('procedure_record')->insertGetId(['fhir_id' => (string) Str::uuid(), 'id_pasien' => $d['id_pasien'], 'id_encounter' => $enc, 'id_practitioner' => $d['dokter_bedah'],
                'kode_prosedur' => 'OP-' . Str::upper(Str::random(4)), 'nama_prosedur' => $d['jenis_operasi'], 'status' => 'preparation', 'waktu_pelaksanaan' => $a]);
            $id = DB::table('layanan_ruang_operasi')->insertGetId(['id_procedure' => $proc, 'id_location' => $d['id_location'], 'id_practitioner' => $d['dokter_bedah'], 'waktu_mulai' => $a, 'waktu_selesai' => $b,
                'jenis_operasi' => $d['jenis_operasi'], 'status_operasi' => 'Terjadwal', 'catatan' => null]);
            DB::table('lm_surgical_checklist')->insert(['id_layanan_ruang_operasi' => $id, 'verified' => 0]);
            foreach ([[$d['dokter_bedah'], 'Dokter Bedah'], [$d['dokter_anestesi'] ?? null, 'Dokter Anestesi']] as [$prac, $peran]) {
                if ($prac) DB::table('care_team')->insert(['fhir_id' => (string) Str::uuid(), 'id_pasien' => $d['id_pasien'], 'id_practitioner' => $prac, 'nama_tim' => "Tim Operasi #$id", 'peran' => $peran, 'status' => 'active']);
            }
            Audit::catat('CREATE', 'layanan_ruang_operasi', $id, (int) $d['id_pasien'], $enc, null, ['ruang' => $d['id_location'], 'mulai' => (string) $a]);
            return $id;
        });
        return $this->successResponse($this->op($id), 'Jadwal operasi berhasil dibuat', 201);
    }

    /** Ubah jadwal hanya saat masih Terjadwal (operasi yang sudah berjalan tidak boleh diubah jadwalnya). */
    public function update(Request $r, int $id)
    {
        $o = $this->op($id);
        if ($o->status_operasi !== 'Terjadwal') $this->gagal('status_operasi', 'Jadwal hanya dapat diubah saat berstatus Terjadwal.');
        $d = $r->validate(['id_location' => 'required|exists:location,id_location', 'waktu_mulai' => 'required|date', 'waktu_selesai' => 'required|date|after:waktu_mulai']);
        $dokter = DB::table('layanan_ruang_operasi')->where('id_layanan_ruang_operasi', $id)->value('id_practitioner');
        if ($x = $this->bentrok((int) $d['id_location'], Carbon::parse($d['waktu_mulai']), Carbon::parse($d['waktu_selesai']), (int) $dokter, $id)) return $this->errorResponse('Perubahan ditolak: ' . $this->pesanBentrok($x), null, 409);
        DB::table('layanan_ruang_operasi')->where('id_layanan_ruang_operasi', $id)->update($d);
        Audit::catat('UPDATE', 'layanan_ruang_operasi', $id, $o->id_pasien, null, ['mulai' => $o->waktu_mulai, 'ruang' => $o->id_location], $d, 'Ubah jadwal');
        return $this->successResponse($this->op($id), 'Jadwal operasi diperbarui');
    }

    private function wajibValidasi(Request $r): void
    {
        if (!$r->user()->bolehValidasi()) {
            Audit::catat('ACCESS_DENIED', 'layanan_ruang_operasi', null, null, null, null, null, 'Validasi tindakan ditolak (403)');
            abort(response()->json(['status' => 'error', 'message' => 'Anda tidak memiliki izin validasi tindakan.'], 403));
        }
    }

    public function checklist(Request $r, int $id)
    {
        $this->wajibValidasi($r);
        $o = $this->op($id);
        if ($o->status_operasi !== 'Terjadwal') $this->gagal('status_operasi', 'Checklist hanya dapat diubah sebelum operasi dimulai.');
        $v = $r->validate(['verified' => 'required|boolean'])['verified'];
        DB::table('lm_surgical_checklist')->updateOrInsert(['id_layanan_ruang_operasi' => $id], ['verified' => $v ? 1 : 0, 'verified_by' => auth()->id(), 'verified_at' => now()]);
        Audit::catat('VALIDATE', 'lm_surgical_checklist', $id, $o->id_pasien, null, ['verified' => (bool) $o->surgical_safety_verified], ['verified' => (bool) $v]);
        return $this->successResponse($this->op($id), 'Surgical Safety Checklist diperbarui');
    }

    public function updateStatus(Request $r, int $id)
    {
        $this->wajibValidasi($r);
        $d = $r->validate(['status_operasi' => 'required|in:Berlangsung,Pasca Operasi - RR,Selesai,Dibatalkan', 'laporan_operasi' => 'nullable|string', 'alasan' => 'nullable|string']);
        $o = $this->op($id); $ke = $d['status_operasi'];
        if (!Jadwal::bolehStatus($o->status_operasi, $ke)) {
            Audit::catat('REJECTED', 'layanan_ruang_operasi', $id, $o->id_pasien, null, ['status' => $o->status_operasi], ['status' => $ke], 'Transisi status operasi ditolak');
            $this->gagal('status_operasi', "Transisi {$o->status_operasi} → $ke tidak diizinkan.");
        }
        $upd = ['status_operasi' => $ke]; $proc = null;
        if ($ke === 'Berlangsung') { if (!$o->surgical_safety_verified) $this->gagal('status_operasi', 'Surgical Safety Checklist wajib diverifikasi sebelum operasi dimulai.'); $proc = 'in-progress'; }
        if ($ke === 'Selesai') { if (empty($d['laporan_operasi'])) $this->gagal('laporan_operasi', 'Laporan operasi wajib diisi.'); $upd += ['waktu_selesai' => now(), 'catatan' => 'LAPORAN OPERASI: ' . $d['laporan_operasi']]; $proc = 'completed'; }
        if ($ke === 'Dibatalkan') { if (strlen(trim((string) ($d['alasan'] ?? ''))) < 5) $this->gagal('alasan', 'Alasan pembatalan wajib diisi.'); $upd['catatan'] = 'DIBATALKAN: ' . $d['alasan']; $proc = 'not-done'; }
        DB::table('layanan_ruang_operasi')->where('id_layanan_ruang_operasi', $id)->update($upd);
        if ($proc) DB::table('procedure_record')->where('id_procedure', $o->id_procedure)->update(['status' => $proc]);
        Audit::catat('UPDATE', 'layanan_ruang_operasi', $id, $o->id_pasien, null, ['status' => $o->status_operasi], ['status' => $ke]);
        if ($ke === 'Selesai') Integrasi::kirimKeRekamMedis('operasi', ['id_procedure' => $o->id_procedure]);
        return $this->successResponse($this->op($id), 'Status operasi berhasil diperbarui');
    }
}
