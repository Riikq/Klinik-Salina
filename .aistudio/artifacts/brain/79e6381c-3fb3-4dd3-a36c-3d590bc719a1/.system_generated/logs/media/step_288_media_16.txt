<?php
namespace App\Support;

use Illuminate\Support\Facades\Log;

/**
 * Titik integrasi lintas modul (FR-INT). Saat ini STUB yang hanya mencatat log, karena data terhubung lewat basis data bersama.
 * Ganti dengan pemanggilan API Kelompok 8 / Kasir setelah kontrak disepakati. Kegagalan harus ditangani tanpa menduplikasi data (FR-INT-03).
 */
class Integrasi
{
    public static function kirimKeRekamMedis(string $jenis, array $payload): void { Log::info("[INTEGRASI Rekam Medis] $jenis", $payload); }
}
