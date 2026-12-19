<?php
namespace App\Support;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Database dipakai bersama banyak kelompok, sehingga nilai enum (mis. status_antrian) bisa berbeda penulisan.
 * Kelas ini membaca definisi enum dari information_schema dan memetakan status logis kita ke nilai yang valid.
 */
class Enum
{
    private static array $cache = [];

    public static function norm(string $v): string { return preg_replace('/[^a-z0-9]/', '', strtolower($v)); }

    public static function opsi(string $tabel, string $kolom): array
    {
        $k = "$tabel.$kolom";
        if (isset(self::$cache[$k])) return self::$cache[$k];
        $r = DB::selectOne('select COLUMN_TYPE ct from information_schema.COLUMNS where TABLE_SCHEMA = database() and TABLE_NAME = ? and COLUMN_NAME = ?', [$tabel, $kolom]);
        $o = [];
        if ($r && str_starts_with(strtolower($r->ct), 'enum')) {
            preg_match_all("/'((?:[^']|'')*)'/", $r->ct, $m);
            $o = array_map(fn ($x) => str_replace("''", "'", $x), $m[1]);
        }
        return self::$cache[$k] = $o;
    }

    public static function cocok(string $nilai, string $logis): bool
    {
        $n = self::norm($nilai);
        foreach (config("salina.sinonim.$logis", [$logis]) as $s) {
            if ($n === $s || (strlen($s) >= 3 && str_starts_with($n, $s))) return true;
        }
        return false;
    }

    /** Nilai logis (menunggu, selesai, merah, ...) dari nilai di database. */
    public static function logis(?string $nilai): ?string
    {
        if ($nilai === null || $nilai === '') return null;
        foreach (array_keys(config('salina.sinonim')) as $l) if (self::cocok($nilai, $l)) return $l;
        return null;
    }

    /** Nilai yang harus ditulis ke kolom enum untuk status logis tertentu. */
    public static function pilih(string $tabel, string $kolom, string $logis): string
    {
        $opsi = self::opsi($tabel, $kolom);
        if (!$opsi) return config("salina.label.$logis", ucfirst($logis));
        foreach ($opsi as $o) if (self::cocok($o, $logis)) return $o;
        throw new RuntimeException("Nilai enum untuk '$logis' tidak ditemukan pada $tabel.$kolom. Pilihan di database: " . implode(', ', $opsi) . '. Tambahkan padanannya di config/salina.php (bagian sinonim).');
    }
}
