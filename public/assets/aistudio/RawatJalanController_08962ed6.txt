<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\{Audit, Enum, Integrasi, Vital};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Rawat jalan: antrian (Kelompok 5) -> encounter -> pemeriksaan (condition/procedure/medication_request) -> charge_item. */
class RawatJalanController extends Controller
{
    private function q()
    {
        return DB::table('antrian as a')
            ->join('pendaftaran as pd', 'pd.id_pendaftaran', '=', 'a.id_pendaftaran')->join('patient as p', 'p.id_pasien', '=', 'pd.id_pasien')
            ->leftJoin('schedule as s', 's.id_jadwal', '=', 'a.id_jadwal')->leftJoin('practitioner as dr', 'dr.id_practitioner', '=', 's.id_practitioner')
            ->leftJoin('healthcare_service as hs', 'hs.id_healthcare_service', '=', 's.id_healthcare_service')
            ->select('a.id_antrian', 'a.kode_antrian', 'a.nomor_urut', 'a.status_antrian', 'a.tanggal_antrian', 'p.id_pasien', 'p.nama_lengkap', 'p.nomor_rekam_medis',
                'dr.nama_lengkap as dokter', 'hs.nama_layanan as poli', 's.waktu_mulai', 's.waktu_selesai', 'pd.id_appointment', 'pd.kode_pendaftaran');
    }

    private function ubah(int $id, string $logis): void
    {
        $upd = ['status_antrian' => Enum::pilih('antrian', 'status_antrian', $logis)];
        if ($logis === 'selesai') $upd['waktu_selesai'] = now();
        DB::table('antrian')->where('id_antrian', $id)->update($upd);
        DB::table('riwayat_antrian')->insert(['id_antrian' => $id, 'status' => Enum::pilih('riwayat_antrian', 'status', $logis), 'waktu_perubahan' => now(), 'diubah_oleh' => auth()->id()]);
    }

    public function index(Request $r)
    {
        $rows = $this->q()->whereDate('a.tanggal_antrian', $r->query('tanggal', today()->toDateString()))->orderBy('hs.nama_layanan')->orderBy('a.nomor_urut')->get();
        foreach ($rows as $x) $x->status = Enum::logis($x->status_antrian);
        if ($r->filled('status')) $rows = $rows->where('status', $r->status)->values();
        return $this->successResponse($rows, 'Daftar antrian rawat jalan');
    }

    public function show(int $id) { return $this->successResponse($this->q()->where('a.id_antrian', $id)->first() ?? abort(404), 'Detail antrian'); }

    public function panggil(int $id)
    {
        $a = DB::table('antrian')->where('id_antrian', $id)->first() ?? abort(404);
        $lv = Enum::logis($a->status_antrian);
        if (!in_array($lv, ['menunggu', 'dipanggil'])) $this->gagal('status', 'Hanya antrian berstatus Menunggu atau Dipanggil yang dapat dipanggil.');
        $this->ubah($id, 'dipanggil');
        Audit::catat('UPDATE', 'antrian', $id, null, null, ['status' => $a->status_antrian], ['status' => 'dipanggil'], $lv === 'dipanggil' ? 'Panggil ulang' : 'Panggil');
        return $this->successResponse(['id_antrian' => $id, 'status' => 'dipanggil'], ($lv === 'dipanggil' ? 'Memanggil ulang ' : 'Memanggil ') . $a->kode_antrian);
    }

    public function mulai(int $id)
    {
        $a = $this->q()->where('a.id_antrian', $id)->first() ?? abort(404);
        $lv = Enum::logis($a->status_antrian);
        if (!in_array($lv, ['dipanggil', 'diperiksa'])) $this->gagal('status', 'Panggil pasien terlebih dahulu.');
        if ($lv === 'dipanggil') { $this->ubah($id, 'diperiksa'); Audit::catat('UPDATE', 'antrian', $id, $a->id_pasien, null, ['status' => 'dipanggil'], ['status' => 'diperiksa']); }
        return $this->successResponse(['id_antrian' => $id, 'status' => 'diperiksa'], 'Pemeriksaan dimulai');
    }

    public function selesai(Request $r, int $id)
    {
        $a = $this->q()->where('a.id_antrian', $id)->first() ?? abort(404);
        if (Enum::logis($a->status_antrian) !== 'diperiksa') $this->gagal('status', 'Pasien belum berstatus Sedang Diperiksa.');
        $d = $r->validate([
            'anamnesis_keluhan' => 'required|string', 'diagnosis_kode' => ['required', 'regex:/^[A-Za-z]\d{2}(\.\d{1,2})?$/'], 'diagnosis_nama' => 'required|string', 'tindakan_medis' => 'nullable|string',
            'tarif' => 'required|numeric|min:0', 'tekanan_darah' => ['nullable', 'regex:/^\d{2,3}\/\d{2,3}$/'], 'frekuensi_nadi' => 'nullable|integer|between:0,300', 'suhu_tubuh' => 'nullable|numeric|between:25,45', 'spo2' => 'nullable|integer|between:0,100',
            'resep' => 'nullable|array', 'resep.*.id_medication' => 'required_with:resep|exists:medication,id_medication', 'resep.*.dosis' => 'nullable|string', 'resep.*.frekuensi' => 'nullable|string', 'resep.*.jumlah' => 'nullable|integer|min:1',
        ], ['diagnosis_kode.regex' => 'Kode ICD-10 tidak valid, contoh: J00 atau A09.0.']);
        $pr = $this->pr();
        DB::transaction(function () use ($d, $a, $pr, $id) {
            $enc = DB::table('encounter')->where('id_pasien', $a->id_pasien)->where('jenis_encounter', config('salina.encounter.jenis.rajal'))
                ->where('status', config('salina.encounter.status.aktif'))->whereDate('waktu_mulai', $a->tanggal_antrian)->value('id_encounter')
                ?? $this->encBuat($a->id_pasien, 'rajal', null, $d['anamnesis_keluhan'], $a->id_appointment);
            DB::table('encounter')->where('id_encounter', $enc)->update(['alasan_kunjungan' => $d['anamnesis_keluhan']]);
            [$sis, $dia] = isset($d['tekanan_darah']) ? explode('/', $d['tekanan_darah']) : [null, null];
            Vital::simpan($a->id_pasien, $enc, $pr, ['sis' => $sis, 'dia' => $dia, 'hr' => $d['frekuensi_nadi'] ?? null, 'suhu' => $d['suhu_tubuh'] ?? null, 'spo2' => $d['spo2'] ?? null]);
            DB::table('condition_record')->insert(['fhir_id' => (string) Str::uuid(), 'id_pasien' => $a->id_pasien, 'id_encounter' => $enc, 'id_practitioner' => $pr,
                'kode_diagnosis' => strtoupper($d['diagnosis_kode']), 'nama_diagnosis' => $d['diagnosis_nama'], 'kategori' => 'encounter-diagnosis', 'status_klinis' => 'active',
                'status_verifikasi' => 'unconfirmed', 'tanggal_diagnosis' => today(), 'catatan' => $d['anamnesis_keluhan']]);
            if (!empty($d['tindakan_medis'])) DB::table('procedure_record')->insert(['fhir_id' => (string) Str::uuid(), 'id_pasien' => $a->id_pasien, 'id_encounter' => $enc, 'id_practitioner' => $pr,
                'kode_prosedur' => 'RJ-' . Str::upper(Str::random(4)), 'nama_prosedur' => $d['tindakan_medis'], 'status' => 'completed', 'waktu_pelaksanaan' => now()]);
            foreach ($d['resep'] ?? [] as $rs) DB::table('medication_request')->insert(['fhir_id' => (string) Str::uuid(), 'id_pasien' => $a->id_pasien, 'id_medication' => $rs['id_medication'], 'id_practitioner' => $pr, 'id_encounter' => $enc,
                'dosis' => $rs['dosis'] ?? '-', 'frekuensi' => $rs['frekuensi'] ?? '-', 'rute_pemberian' => 'oral', 'jumlah' => $rs['jumlah'] ?? 1, 'status' => 'active', 'tanggal_resep' => now()]);
            DB::table('charge_item')->insert(['fhir_id' => (string) Str::uuid(), 'id_pasien' => $a->id_pasien, 'id_encounter' => $enc, 'kode_tagihan' => 'RAJAL', 'nama_tagihan' => 'Jasa pemeriksaan ' . ($a->poli ?? 'poliklinik'),
                'jumlah' => 1, 'harga_satuan' => $d['tarif'], 'total_harga' => $d['tarif'], 'tanggal_tagihan' => now(), 'status' => 'billable']);
            $this->encSelesai($enc);
            $this->ubah($id, 'selesai');
            Audit::catat('CREATE', 'condition_record', $d['diagnosis_kode'], $a->id_pasien, $enc, null, ['icd10' => $d['diagnosis_kode'], 'tarif' => $d['tarif']], 'Pemeriksaan rawat jalan selesai');
            Integrasi::kirimKeRekamMedis('rawat_jalan', ['id_encounter' => $enc, 'icd10' => $d['diagnosis_kode']]);
        });
        return $this->successResponse(['id_antrian' => $id, 'status' => 'selesai'], 'Pemeriksaan tersimpan. Tagihan diteruskan.', 201);
    }
}
