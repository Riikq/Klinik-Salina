<?php
namespace App\Support;

/** Triase IGD sesuai ambang BVA-1 pada Laporan Kemajuan. Level: 1=hijau, 2=kuning, 3=merah. */
class Triase
{
    public const LABEL = ['merah' => 'Merah – Resusitasi (P1)', 'kuning' => 'Kuning – Urgen (P2)', 'hijau' => 'Hijau – Non Urgen (P3)', 'hitam' => 'Hitam – Meninggal (P0)'];

    /** @return array{kategori:?string, manual:bool, warning:bool} kategori = merah|kuning|hijau|hitam|null */
    public static function hitung(?int $spo2, ?int $gcs, int $nadi, ?int $sistolik = null): array
    {
        if ($nadi === 0 && $spo2 === 0) return ['kategori' => 'hitam', 'manual' => false, 'warning' => false];
        $lv = [1];
        if ($spo2 !== null) $lv[] = $spo2 < 90 ? 3 : ($spo2 < 95 ? 2 : 1);
        if ($gcs !== null)  $lv[] = $gcs <= 8 ? 3 : ($gcs <= 12 ? 2 : 1);
        $lv[] = ($nadi < 50 || $nadi > 140) ? 3 : ($nadi >= 110 ? 2 : 1);
        if ($sistolik !== null) $lv[] = $sistolik < 90 ? 3 : 1;
        $max = max($lv);
        $nama = [1 => 'hijau', 2 => 'kuning', 3 => 'merah'][$max];
        if ($spo2 === null || $gcs === null) { // fail-safe: tidak boleh Hijau bila data tidak lengkap
            return ['kategori' => $max >= 2 ? $nama : null, 'manual' => true, 'warning' => $max === 3];
        }
        return ['kategori' => $nama, 'manual' => false, 'warning' => $max === 3];
    }
}
