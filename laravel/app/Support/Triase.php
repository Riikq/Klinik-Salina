<?php

namespace App\Support;

final class Triase
{
    public const PRIORITAS = [
        'merah' => 1,
        'kuning' => 2,
        'hijau' => 3,
        'hitam' => 4,
    ];

    /**
     * Aturan BVA-1: menghitung saran kategori triase berdasarkan tanda vital dan GCS.
     */
    public static function hitungSaran(array $vital): array
    {
        $nadi = isset($vital['frekuensi_nadi']) ? (int) $vital['frekuensi_nadi'] : null;
        $napas = isset($vital['frekuensi_napas']) ? (int) $vital['frekuensi_napas'] : null;
        $suhu = isset($vital['suhu_tubuh']) ? (float) $vital['suhu_tubuh'] : null;
        $spo2 = isset($vital['spo2']) ? (int) $vital['spo2'] : null;
        $gcs = isset($vital['skor_gcs']) ? (int) $vital['skor_gcs'] : null;

        $sistolik = null;
        if (! empty($vital['tekanan_darah']) && preg_match('/^(\d+)\s*\/\s*(\d+)$/', (string) $vital['tekanan_darah'], $m)) {
            $sistolik = (int) $m[1];
        }

        if ($gcs !== null && $gcs <= 3 && ($nadi === 0 || $napas === 0)) {
            return ['kategori' => 'hitam', 'alasan' => 'Henti napas/sirkulasi (GCS ≤ 3, nadi/napas 0)'];
        }

        $pemicuMerah = [];
        if ($spo2 !== null && $spo2 < 90) {
            $pemicuMerah[] = "SpO2 {$spo2}% (< 90%)";
        }
        if ($gcs !== null && $gcs <= 12) {
            $pemicuMerah[] = "GCS {$gcs} (≤ 12)";
        }
        if ($sistolik !== null && ($sistolik < 90 || $sistolik > 200)) {
            $pemicuMerah[] = "TD sistolik {$sistolik} mmHg";
        }
        if ($nadi !== null && ($nadi < 45 || $nadi > 130)) {
            $pemicuMerah[] = "Nadi {$nadi} x/mnt";
        }
        if ($napas !== null && ($napas < 10 || $napas > 30)) {
            $pemicuMerah[] = "Napas {$napas} x/mnt";
        }

        if (! empty($pemicuMerah)) {
            return ['kategori' => 'merah', 'alasan' => implode('; ', $pemicuMerah)];
        }

        $pemicuKuning = [];
        if ($spo2 !== null && $spo2 <= 94) {
            $pemicuKuning[] = "SpO2 {$spo2}% (90–94%)";
        }
        if ($gcs !== null && $gcs < 15) {
            $pemicuKuning[] = "GCS {$gcs} (13–14)";
        }
        if ($sistolik !== null && ($sistolik < 100 || $sistolik >= 160)) {
            $pemicuKuning[] = "TD sistolik {$sistolik} mmHg";
        }
        if ($nadi !== null && ($nadi < 55 || $nadi > 110)) {
            $pemicuKuning[] = "Nadi {$nadi} x/mnt";
        }
        if ($suhu !== null && ($suhu >= 38.5 || $suhu < 35.5)) {
            $pemicuKuning[] = "Suhu {$suhu} °C";
        }

        if (! empty($pemicuKuning)) {
            return ['kategori' => 'kuning', 'alasan' => implode('; ', $pemicuKuning)];
        }

        return ['kategori' => 'hijau', 'alasan' => 'Tanda vital dan kesadaran stabil'];
    }
}
