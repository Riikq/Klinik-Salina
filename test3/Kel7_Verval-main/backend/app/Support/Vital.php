<?php
namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Tanda vital disimpan sebagai baris `observation` (kode LOINC) sesuai ERD. */
class Vital
{
    public const KODE = [
        'sis' => ['8480-6', 'Tekanan darah sistolik', 'mmHg'], 'dia' => ['8462-4', 'Tekanan darah diastolik', 'mmHg'],
        'hr' => ['8867-4', 'Denyut nadi', '/menit'], 'suhu' => ['8310-5', 'Suhu tubuh', '°C'],
        'spo2' => ['59408-5', 'Saturasi oksigen (SpO2)', '%'], 'gcs' => ['9269-2', 'Glasgow Coma Scale', 'skor'],
    ];

    public static function simpan(int $idPasien, int $idEnc, int $idPr, array $nilai): void
    {
        foreach ($nilai as $k => $v) {
            if ($v === null || $v === '' || !isset(self::KODE[$k])) continue;
            [$kode, $nama, $sat] = self::KODE[$k];
            DB::table('observation')->insert([
                'fhir_id' => (string) Str::uuid(), 'id_pasien' => $idPasien, 'id_encounter' => $idEnc, 'id_practitioner' => $idPr,
                'kategori' => 'vital-signs', 'kode_observasi' => $kode, 'nama_observasi' => $nama,
                'nilai' => $v, 'satuan' => $sat, 'waktu_observasi' => now(), 'status' => 'final',
            ]);
        }
    }

    /** @return array<string,float> kunci kode LOINC => nilai */
    public static function untuk(array $idEnc): array
    {
        if (!$idEnc) return [];
        $kodes = array_map(fn ($x) => $x[0], self::KODE);
        $out = [];
        foreach (DB::table('observation')->whereIn('id_encounter', $idEnc)->whereIn('kode_observasi', $kodes)->orderBy('waktu_observasi')->get() as $o) {
            $out[$o->id_encounter][$o->kode_observasi] = (float) $o->nilai;
        }
        return $out;
    }
}
