<?php

namespace App\Services;

use App\Models\Antrian;
use App\Models\Patient;
use App\Models\Pendaftaran;
use Illuminate\Support\Facades\Cache;

/**
 * Penomoran dihitung dari data yang sudah ada (tanpa tabel penghitung tambahan di luar ERD).
 * Semua pembuatan nomor dijalankan di dalam kunci global singkat (lihat serial()), jadi aman dari tabrakan.
 */
class NomorService
{
    /** Menjalankan $fn satu per satu (antar proses). Panggil DI LUAR transaksi database. */
    public function serial(callable $fn)
    {
        return Cache::lock('salina:nomor', 20)->block(15, $fn);
    }

    public function rekamMedis(): string
    {
        $maks = 0;
        foreach (Patient::query()->pluck('nomor_rekam_medis') as $rm) {
            if (preg_match('/(\d+)\s*$/', (string) $rm, $m)) {
                $maks = max($maks, (int) $m[1]);
            }
        }
        do {
            $rm = 'RM-'.str_pad(++$maks, 6, '0', STR_PAD_LEFT);
        } while (Patient::where('nomor_rekam_medis', $rm)->exists());

        return $rm;
    }

    public function kodePendaftaran(string $tanggal): string
    {
        $awal = 'SLN-'.date('dmy', strtotime($tanggal)).'-';
        $maks = 0;
        foreach (Pendaftaran::where('kode_pendaftaran', 'like', $awal.'%')->pluck('kode_pendaftaran') as $kode) {
            $maks = max($maks, (int) substr($kode, strlen($awal)));
        }

        return $awal.str_pad($maks + 1, 3, '0', STR_PAD_LEFT);
    }

    /** Nomor urut antrian berikutnya untuk satu awalan (mis. "U") pada satu tanggal. */
    public function nomorAntrian(string $awalan, string $tanggal): int
    {
        return 1 + (int) Antrian::where('tanggal_antrian', $tanggal)
            ->where('kode_antrian', 'like', $awalan.'-%')->max('nomor_urut');
    }
}
