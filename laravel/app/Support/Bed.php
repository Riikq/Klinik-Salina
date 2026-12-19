<?php

namespace App\Support;

use App\Models\Location;
use App\Models\RawatInap;

final class Bed
{
    public const STATUS_KOSONG = 'Kosong';
    public const STATUS_TERISI = 'Terisi';
    public const STATUS_DIBERSIHKAN = 'Dibersihkan';
    public const STATUS_PEMELIHARAAN = 'Pemeliharaan';

    /**
     * Aturan ST-1: transisi manual yang diizinkan di luar alur admisi/pemulangan otomatis.
     */
    public static function transisiManualValid(string $dari, string $ke): bool
    {
        if ($dari === $ke) {
            return true;
        }

        return match ($dari) {
            self::STATUS_DIBERSIHKAN => in_array($ke, [self::STATUS_KOSONG, self::STATUS_PEMELIHARAAN], true),
            self::STATUS_KOSONG => in_array($ke, [self::STATUS_DIBERSIHKAN, self::STATUS_PEMELIHARAAN], true),
            self::STATUS_PEMELIHARAAN => in_array($ke, [self::STATUS_KOSONG, self::STATUS_DIBERSIHKAN], true),
            default => false,
        };
    }

    public static function hitungStatistik(): array
    {
        $totalBed = Location::where('jenis_lokasi', 'Bed')->where('status', 'active')->count();
        $terisi = RawatInap::whereIn('status_inap', ['Dirawat', 'Rencana Pulang'])->count();
        $bor = $totalBed > 0 ? round(($terisi / $totalBed) * 100, 1) : 0.0;

        $pulangList = RawatInap::where('status_inap', 'Pulang')
            ->whereNotNull('tanggal_keluar')
            ->get();

        $totalHari = 0.0;
        foreach ($pulangList as $ri) {
            $hari = max(1, $ri->tanggal_masuk->diffInHours($ri->tanggal_keluar) / 24);
            $totalHari += $hari;
        }

        $alos = $pulangList->count() > 0 ? round($totalHari / $pulangList->count(), 1) : 0.0;

        return [
            'total_bed' => $totalBed,
            'terisi' => $terisi,
            'bor_persen' => $bor,
            'alos_hari' => $alos,
        ];
    }
}
