<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\{Audit, Enum, Integrasi, Triase, Vital};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * SRS 4.5: penetapan triase adalah keputusan tenaga kesehatan; petugas menginput sesuai hasil.
 * Sistem hanya memberi SARAN dari tanda vital (ambang BVA-1). Beda dari saran => wajib alasan.
 */
class IgdTriageController extends Controller
{
    public const AKTIF = 'Ditangani IGD';
    private const DISPOSISI = 'Ditangani IGD,Rawat Jalan,Transfer Rawat Inap,Rujuk Ruang Operasi,Pulang';

    private function aturanVital(): array
    {
        return ['tekanan_darah' => ['required', 'regex:/^\d{2,3}\/\d{2,3}$/'], 'frekuensi_nadi' => 'required|integer|between:0,300', 'suhu_tubuh' => 'nullable|numeric|between:25,45',
            'spo2' => 'nullable|integer|between:0,100', 'skor_gcs' => 'nullable|integer|between:3,15'];
    }
    private function pesan(): array
    {
        return ['tekanan_darah.regex' => 'Tekanan darah harus berformat 120/80 (angka positif).', 'frekuensi_nadi.between' => 'Nadi harus antara 0–300.',
            'spo2.between' => 'Nilai SpO2 harus 0%–100%.', 'spo2.integer' => 'Nilai SpO2 harus bilangan bulat.', 'skor_gcs.between' => 'GCS harus antara 3–15.'];
    }
    private function hitung(array $d): array
    {
        return Triase::hitung(isset($d['spo2']) ? (int) $d['spo2'] : null, isset($d['skor_gcs']) ? (int) $d['skor_gcs'] : null, (int) $d['frekuensi_nadi'], (int) explode('/', $d['tekanan_darah'])[0]);
    }

    /** Pratinjau saran tanpa menyimpan. */
    public function saran(Request $r)
    {
        $d = $r->validate($this->aturanVital(), $this->pesan());
        $h = $this->hitung($d);
        return $this->successResponse(['kategori_saran' => $h['kategori'], 'label' => $h['kategori'] ? Triase::LABEL[$h['kategori']] : null,
            'perlu_penilaian_manual' => $h['manual'], 'peringatan_kritis' => $h['warning']], 'Saran triase (keputusan akhir oleh tenaga kesehatan)');
    }

    private function daftar(string $tgl, ?string $status = null)
    {
        $rows = DB::table('layanan_igd_triase as t')
            ->join('encounter as e', 'e.id_encounter', '=', 't.id_encounter')->join('patient as p', 'p.id_pasien', '=', 'e.id_pasien')
            ->leftJoin('lm_triase_saran as s', 's.id_layanan_igd_triase', '=', 't.id_layanan_igd_triase')
            ->whereDate('t.waktu_triase', $tgl)
            ->when($status, fn ($q) => $q->where('t.status_triase', $status))
            ->get(['t.id_layanan_igd_triase as id', 't.id_encounter', 'e.id_pasien', 'p.nama_lengkap', 'p.nomor_rekam_medis', 't.waktu_triase', 't.kategori_triase', 't.prioritas',
                't.keluhan_utama', 't.catatan_triase', 't.status_triase as status_lanjut', 's.kategori_saran', 's.perlu_penilaian_manual', 's.override', 's.alasan_override', 's.penentu_klinis']);
        $vital = Vital::untuk($rows->pluck('id_encounter')->all());
        $rank = ['merah' => 0, 'kuning' => 1, 'hijau' => 2, 'hitam' => 3];
        foreach ($rows as $x) {
            $v = $vital[$x->id_encounter] ?? [];
            $x->kategori = Enum::logis($x->kategori_triase);
            $x->peringatan_kritis = $x->kategori === 'merah';
            $x->vital = ['tekanan_darah' => isset($v['8480-6']) ? (int) $v['8480-6'] . '/' . (int) ($v['8462-4'] ?? 0) : null, 'nadi' => $v['8867-4'] ?? null, 'suhu' => $v['8310-5'] ?? null, 'spo2' => $v['59408-5'] ?? null, 'gcs' => $v['9269-2'] ?? null];
        }
        return $rows->sortBy([fn ($a, $b) => ($rank[$a->kategori] ?? -1) <=> ($rank[$b->kategori] ?? -1), fn ($a, $b) => strcmp($a->waktu_triase, $b->waktu_triase)])->values();
    }

    public function index(Request $r)
    {
        return $this->successResponse($this->daftar($r->query('tanggal', today()->toDateString()), $r->query('status_lanjut')), 'Daftar pelayanan IGD (urut prioritas)');
    }

    public function show(int $id)
    {
        $row = DB::table('layanan_igd_triase')->where('id_layanan_igd_triase', $id)->first() ?? abort(404);
        return $this->successResponse($this->daftar(substr($row->waktu_triase, 0, 10))->firstWhere('id', $id), 'Detail pelayanan IGD');
    }

    public function store(Request $r)
    {
        $d = $r->validate($this->aturanVital() + [
            'id_pasien' => 'required|exists:patient,id_pasien', 'keluhan_utama' => 'required|string', 'tindakan_awal' => 'nullable|string',
            'kategori_triase' => 'nullable|in:merah,kuning,hijau,hitam', 'penentu_klinis' => 'required|string|max:150', 'alasan_override' => 'nullable|string|max:255',
        ], $this->pesan() + ['penentu_klinis.required' => 'Nama dokter/perawat yang menetapkan triase wajib diisi.']);

        $h = $this->hitung($d);
        $final = $d['kategori_triase'] ?? $h['kategori'];
        if ($final === null) $this->gagal('kategori_triase', 'SpO2/GCS belum lengkap: kategori triase wajib ditetapkan oleh tenaga kesehatan.');
        $override = $h['kategori'] !== null && $final !== $h['kategori'];
        if ($override && strlen(trim((string) ($d['alasan_override'] ?? ''))) < 5) $this->gagal('alasan_override', "Kategori berbeda dari saran sistem ({$h['kategori']}); alasan wajib diisi.");
        $pr = $this->pr();
        [$sis, $dia] = array_map('intval', explode('/', $d['tekanan_darah']));

        $id = DB::transaction(function () use ($d, $h, $final, $override, $pr, $sis, $dia) {
            $enc = $this->encBuat((int) $d['id_pasien'], 'igd', $this->lokasiIgd(), $d['keluhan_utama']);
            Vital::simpan((int) $d['id_pasien'], $enc, $pr, ['sis' => $sis, 'dia' => $dia, 'hr' => $d['frekuensi_nadi'], 'suhu' => $d['suhu_tubuh'] ?? null, 'spo2' => $d['spo2'] ?? null, 'gcs' => $d['skor_gcs'] ?? null]);
            $id = DB::table('layanan_igd_triase')->insertGetId([
                'id_encounter' => $enc, 'waktu_triase' => now(), 'kategori_triase' => Enum::pilih('layanan_igd_triase', 'kategori_triase', $final), 'keluhan_utama' => $d['keluhan_utama'],
                'prioritas' => ['merah' => 'P1', 'kuning' => 'P2', 'hijau' => 'P3', 'hitam' => 'P0'][$final], 'catatan_triase' => trim($d['tindakan_awal'] ?? ''), 'status_triase' => self::AKTIF]);
            DB::table('lm_triase_saran')->insert(['id_layanan_igd_triase' => $id, 'kategori_saran' => $h['kategori'], 'perlu_penilaian_manual' => $h['manual'], 'override' => $override,
                'alasan_override' => $override ? $d['alasan_override'] : null, 'penentu_klinis' => $d['penentu_klinis'], 'dicatat_oleh' => auth()->id(), 'created_at' => now()]);
            Audit::catat('CREATE', 'layanan_igd_triase', $id, (int) $d['id_pasien'], $enc, null, ['final' => $final, 'saran' => $h['kategori'], 'override' => $override, 'penentu' => $d['penentu_klinis']]);
            return $id;
        });
        $pesan = 'Triase tersimpan: ' . Triase::LABEL[$final] . ($override ? ' (berbeda dari saran sistem, alasan tercatat)' : '');
        if ($final === 'merah' || $h['warning']) $pesan .= '. PERINGATAN DINI: parameter vital kritis, segera lakukan resusitasi';
        return $this->successResponse(['id' => $id, 'kategori' => $final, 'kategori_saran' => $h['kategori'], 'override' => $override, 'peringatan_kritis' => $final === 'merah' || $h['warning']], $pesan, 201);
    }

    public function updateDisposisi(Request $r, int $id)
    {
        $d = $r->validate(['status_lanjut' => 'required|in:' . self::DISPOSISI]);
        $t = DB::table('layanan_igd_triase')->where('id_layanan_igd_triase', $id)->first() ?? abort(404);
        if ($t->status_triase !== self::AKTIF) $this->gagal('status_lanjut', "Disposisi sudah ditetapkan ({$t->status_triase}) dan tidak dapat diubah.");
        DB::table('layanan_igd_triase')->where('id_layanan_igd_triase', $id)->update(['status_triase' => $d['status_lanjut']]);
        if ($d['status_lanjut'] === 'Pulang') $this->encSelesai($t->id_encounter);
        Audit::catat('UPDATE', 'layanan_igd_triase', $id, null, $t->id_encounter, ['status' => $t->status_triase], ['status' => $d['status_lanjut']]);
        Integrasi::kirimKeRekamMedis('igd', ['id_encounter' => $t->id_encounter, 'disposisi' => $d['status_lanjut']]);
        return $this->successResponse(['id' => $id, 'status_lanjut' => $d['status_lanjut']], 'Status disposisi IGD berhasil diperbarui');
    }
}
