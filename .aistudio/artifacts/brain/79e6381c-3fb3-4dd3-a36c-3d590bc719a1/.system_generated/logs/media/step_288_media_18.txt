<?php
namespace App\Support;

use Illuminate\Support\Facades\DB;

/** Bed = baris `location` berjenis Bed. Status 4-state (ST-1) disimpan di tabel tambahan lm_bed_status. */
class Bed
{
    public const TRANSISI = ['Kosong' => ['Terisi', 'Pemeliharaan'], 'Terisi' => ['Dibersihkan'], 'Dibersihkan' => ['Kosong'], 'Pemeliharaan' => ['Kosong']];

    public static function boleh(string $dari, string $ke): bool { return in_array($ke, self::TRANSISI[$dari] ?? [], true); }

    public static function lokasi(string $jenis)
    {
        return DB::table('location')->whereIn(DB::raw('lower(jenis_lokasi)'), config("salina.lokasi.$jenis"))->orderBy('nama_lokasi')->get();
    }

    /** Daftar bed + status turunan + pasien yang dirawat. Sumber kebenaran "Terisi" = admisi aktif. */
    public static function daftar()
    {
        $beds = self::lokasi('bed');
        $adm = DB::table('layanan_rawat_inap as r')
            ->join('encounter as e', 'e.id_encounter', '=', 'r.id_encounter')
            ->join('patient as p', 'p.id_pasien', '=', 'e.id_pasien')
            ->whereNull('r.tanggal_keluar')
            ->select('r.id_layanan_rawat_inap as id_ranap', 'r.id_location', 'r.id_encounter', 'r.tanggal_masuk', 'r.diagnosis_masuk', 'p.id_pasien', 'p.nama_lengkap', 'p.nomor_rekam_medis')
            ->get()->keyBy('id_location');
        $lm = DB::table('lm_bed_status')->pluck('status_bed', 'id_location');
        foreach ($beds as $b) {
            $b->adm = $adm[$b->id_location] ?? null;
            $s = $lm[$b->id_location] ?? 'Kosong';
            $b->status = $b->adm ? 'Terisi' : ($s === 'Terisi' ? 'Kosong' : $s);
        }
        return $beds;
    }

    public static function set(int $idLoc, string $status): void
    {
        DB::table('lm_bed_status')->updateOrInsert(['id_location' => $idLoc], ['status_bed' => $status, 'updated_at' => now()]);
    }

    public static function bor($beds): float
    {
        return $beds->count() ? round($beds->where('status', 'Terisi')->count() / $beds->count() * 100, 1) : 0.0;
    }

    public static function alos(): float
    {
        $r = DB::table('layanan_rawat_inap')->whereNotNull('tanggal_keluar')->get(['tanggal_masuk', 'tanggal_keluar']);
        if (!$r->count()) return 0.0;
        return round($r->avg(fn ($x) => max(1, (strtotime($x->tanggal_keluar) - strtotime($x->tanggal_masuk)) / 86400)), 1);
    }
}
