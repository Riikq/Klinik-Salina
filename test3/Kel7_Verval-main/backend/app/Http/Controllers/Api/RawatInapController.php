<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\{Audit, Bed, Integrasi};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RawatInapController extends Controller
{
    public const SELESAI = 'Selesai / Pulang';

    private function adm(int $id)
    {
        return DB::table('layanan_rawat_inap as r')->join('encounter as e', 'e.id_encounter', '=', 'r.id_encounter')->join('patient as p', 'p.id_pasien', '=', 'e.id_pasien')
            ->leftJoin('location as l', 'l.id_location', '=', 'r.id_location')->where('r.id_layanan_rawat_inap', $id)
            ->first(['r.id_layanan_rawat_inap as id', 'r.id_encounter', 'r.id_location', 'l.nama_lokasi as bed', 'r.tanggal_masuk', 'r.tanggal_keluar', 'r.diagnosis_masuk', 'r.status_rawat_inap', 'p.id_pasien', 'p.nama_lengkap', 'p.nomor_rekam_medis']) ?? abort(404);
    }

    public function index(Request $r)
    {
        $q = DB::table('layanan_rawat_inap as r')->join('encounter as e', 'e.id_encounter', '=', 'r.id_encounter')->join('patient as p', 'p.id_pasien', '=', 'e.id_pasien')
            ->leftJoin('location as l', 'l.id_location', '=', 'r.id_location')->orderByDesc('r.tanggal_masuk')->limit(100)
            ->select('r.id_layanan_rawat_inap as id', 'l.nama_lokasi as bed', 'r.tanggal_masuk', 'r.tanggal_keluar', 'r.status_rawat_inap', 'p.id_pasien', 'p.nama_lengkap', 'p.nomor_rekam_medis');
        if ($r->filled('status_inap')) $q->where('r.status_rawat_inap', $r->status_inap);
        if ($r->boolean('aktif')) $q->whereNull('r.tanggal_keluar');
        return $this->successResponse($q->get(), 'Daftar pelayanan rawat inap');
    }

    public function show(int $id)
    {
        $a = $this->adm($id);
        $a->cppt = $this->cpptList($a->id_encounter);
        return $this->successResponse($a, 'Detail rawat inap beserta CPPT');
    }

    public function admisi(Request $r)
    {
        $d = $r->validate(['id_location' => 'required|integer', 'id_pasien' => 'required|exists:patient,id_pasien', 'diagnosis_masuk' => 'required|string']);
        $beds = Bed::daftar();
        $b = $beds->firstWhere('id_location', (int) $d['id_location']) ?? $this->gagal('id_location', 'Bed tidak ditemukan.');
        if ($b->status !== 'Kosong') {
            Audit::catat('REJECTED', 'lm_bed_status', $b->id_location, (int) $d['id_pasien'], null, ['status' => $b->status], null, 'Admisi ditolak');
            return $this->errorResponse("Bed {$b->nama_lokasi} tidak tersedia (status saat ini: {$b->status})", null, 409);
        }
        if ($beds->contains(fn ($x) => $x->adm && (int) $x->adm->id_pasien === (int) $d['id_pasien'])) $this->gagal('id_pasien', 'Pasien ini masih dirawat di bed lain.');
        $id = DB::transaction(function () use ($d) {
            DB::table('location')->where('id_location', $d['id_location'])->lockForUpdate()->first();
            $enc = $this->encBuat((int) $d['id_pasien'], 'ranap', (int) $d['id_location'], $d['diagnosis_masuk']);
            $id = DB::table('layanan_rawat_inap')->insertGetId(['id_encounter' => $enc, 'id_location' => $d['id_location'], 'tanggal_masuk' => now(), 'diagnosis_masuk' => $d['diagnosis_masuk'], 'status_rawat_inap' => 'Dirawat']);
            Bed::set((int) $d['id_location'], 'Terisi');
            Audit::catat('CREATE', 'layanan_rawat_inap', $id, (int) $d['id_pasien'], $enc, null, ['bed' => $d['id_location']]);
            return $id;
        });
        return $this->successResponse($this->adm($id), 'Admisi rawat inap berhasil dan status bed menjadi Terisi', 201);
    }

    public function rencanaPulang(int $id)
    {
        $a = $this->adm($id);
        if ($a->status_rawat_inap !== 'Dirawat') $this->gagal('status', 'Hanya pasien berstatus Dirawat yang dapat diberi rencana pulang.');
        DB::table('layanan_rawat_inap')->where('id_layanan_rawat_inap', $id)->update(['status_rawat_inap' => 'Rencana Pulang']);
        Audit::catat('UPDATE', 'layanan_rawat_inap', $id, $a->id_pasien, $a->id_encounter, ['status' => 'Dirawat'], ['status' => 'Rencana Pulang']);
        return $this->successResponse($this->adm($id), 'Status diubah menjadi Rencana Pulang');
    }

    public function pulang(Request $r, int $id)
    {
        $r->validate(['konfirmasi' => 'accepted'], ['konfirmasi.accepted' => 'Konfirmasi discharge wajib dicentang.']);
        $a = $this->adm($id);
        if ($a->tanggal_keluar || $a->status_rawat_inap === self::SELESAI) $this->gagal('status', 'Pasien pada sesi rawat inap ini sudah dipulangkan.');
        DB::transaction(function () use ($a, $id) {
            DB::table('layanan_rawat_inap')->where('id_layanan_rawat_inap', $id)->update(['tanggal_keluar' => now(), 'status_rawat_inap' => self::SELESAI]);
            $this->encSelesai($a->id_encounter);
            $malam = max(1, (int) ceil((time() - strtotime($a->tanggal_masuk)) / 86400));
            DB::table('charge_item')->insert(['fhir_id' => (string) Str::uuid(), 'id_pasien' => $a->id_pasien, 'id_encounter' => $a->id_encounter, 'kode_tagihan' => 'RANAP', 'nama_tagihan' => "Rawat inap {$a->bed} × $malam malam",
                'jumlah' => $malam, 'harga_satuan' => config('salina.tarif.bed_per_malam'), 'total_harga' => $malam * config('salina.tarif.bed_per_malam'), 'tanggal_tagihan' => now(), 'status' => 'billable']);
            Bed::set($a->id_location, 'Dibersihkan');
            Audit::catat('UPDATE', 'layanan_rawat_inap', $id, $a->id_pasien, $a->id_encounter, ['status' => $a->status_rawat_inap], ['status' => self::SELESAI, 'malam' => $malam], 'Discharge');
            Integrasi::kirimKeRekamMedis('discharge_rawat_inap', ['id_encounter' => $a->id_encounter]);
        });
        return $this->successResponse($this->adm($id), 'Pasien berhasil dipulangkan dan status bed berubah menjadi Dibersihkan');
    }

    public function mutasi(Request $r, int $id)
    {
        $tujuan = (int) $r->validate(['id_location_tujuan' => 'required|integer'])['id_location_tujuan'];
        $a = $this->adm($id);
        if ($a->tanggal_keluar) $this->gagal('status', 'Pasien sudah dipulangkan.');
        $t = Bed::daftar()->firstWhere('id_location', $tujuan) ?? $this->gagal('id_location_tujuan', 'Bed tujuan tidak ditemukan.');
        if ($t->status !== 'Kosong') $this->gagal('id_location_tujuan', 'Bed tujuan harus berstatus Kosong.');
        DB::transaction(function () use ($a, $id, $tujuan) {
            DB::table('layanan_rawat_inap')->where('id_layanan_rawat_inap', $id)->update(['id_location' => $tujuan]);
            DB::table('encounter')->where('id_encounter', $a->id_encounter)->update(['id_location' => $tujuan]);
            Bed::set($a->id_location, 'Dibersihkan'); Bed::set($tujuan, 'Terisi');
            Audit::catat('UPDATE', 'layanan_rawat_inap', $id, $a->id_pasien, $a->id_encounter, ['bed' => $a->id_location], ['bed' => $tujuan], 'Mutasi kamar');
        });
        return $this->successResponse($this->adm($id), "Pasien dipindahkan ke {$t->nama_lokasi}");
    }

    private function cpptList(int $enc)
    {
        return DB::table('cppt_entri as c')->leftJoin('practitioner as p', 'p.id_practitioner', '=', 'c.id_practitioner')->where('c.id_encounter', $enc)->orderByDesc('c.tanggal_pencatatan')
            ->get(['c.id_cppt_entri as id', 'c.tanggal_pencatatan as waktu_catat', 'p.nama_lengkap as penulis', 'c.subjektif', 'c.objektif', 'c.asesmen', 'c.perencanaan', 'c.instruksi']);
    }

    public function cpptIndex(int $id) { return $this->successResponse($this->cpptList($this->adm($id)->id_encounter), 'Daftar catatan CPPT pasien'); }

    /** CPPT append-only (tidak ada ubah/hapus). Penulis diambil dari akun login, bukan dari body request. */
    public function cpptStore(Request $r, int $id)
    {
        $a = $this->adm($id);
        if ($a->tanggal_keluar) $this->gagal('status', 'Tidak dapat menambahkan CPPT karena pasien sudah pulang.');
        $d = $r->validate(['subjektif' => 'required|string', 'objektif' => 'required|string', 'asesmen' => 'required|string', 'perencanaan' => 'required|string', 'instruksi' => 'nullable|string']);
        $cid = DB::table('cppt_entri')->insertGetId($d + ['id_encounter' => $a->id_encounter, 'id_practitioner' => $this->pr(), 'tanggal_pencatatan' => now()]);
        Audit::catat('CREATE', 'cppt_entri', $cid, $a->id_pasien, $a->id_encounter);
        return $this->successResponse(['id' => $cid], 'Catatan CPPT (SOAP) berhasil ditambahkan', 201);
    }
}
