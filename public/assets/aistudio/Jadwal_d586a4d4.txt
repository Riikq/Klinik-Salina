<?php
namespace App\Support;

class Jadwal
{
    /** Dua interval bentrok bila beririsan. Mulai tepat saat yang lain selesai TIDAK bentrok. */
    public static function beririsan(int $mulaiA, int $selesaiA, int $mulaiB, int $selesaiB): bool
    {
        return $mulaiA < $selesaiB && $selesaiA > $mulaiB;
    }

    /** Alur status operasi. Tidak boleh melompat atau mundur (kecuali batal dari Terjadwal). */
    public const STATUS = ['Terjadwal' => ['Berlangsung', 'Dibatalkan'], 'Berlangsung' => ['Pasca Operasi - RR'], 'Pasca Operasi - RR' => ['Selesai'], 'Selesai' => [], 'Dibatalkan' => []];

    public static function bolehStatus(string $dari, string $ke): bool { return in_array($ke, self::STATUS[$dari] ?? [], true); }
}
