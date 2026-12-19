<?php

namespace App\Support;

use Carbon\CarbonInterface;

final class Jadwal
{
    /**
     * Memeriksa bentrok dua rentang waktu [mulai, selesai).
     * Batas bersebelahan (selesaiA == mulaiB) diizinkan.
     */
    public static function beririsan(
        CarbonInterface $mulaiA,
        CarbonInterface $selesaiA,
        CarbonInterface $mulaiB,
        CarbonInterface $selesaiB
    ): bool {
        return $mulaiA->lt($selesaiB) && $selesaiA->gt($mulaiB);
    }
}
