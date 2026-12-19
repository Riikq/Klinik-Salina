<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HealthcareService extends Model
{
    public $timestamps = false;
    protected $table = 'healthcare_service';
    protected $primaryKey = 'id_healthcare_service';
    protected $guarded = [];

    /** Awalan nomor antrian: huruf depan kata nama layanan (tanpa "Poli"/"Klinik"), mis. "Poli umum" -> "U". */
    public function getKodeAntrianAttribute(): string
    {
        $kata = preg_split('/\s+/u', preg_replace('/[^\p{L}\p{N}\s]/u', ' ', (string) $this->nama_layanan), -1, PREG_SPLIT_NO_EMPTY);
        $kata = array_values(array_filter($kata, fn ($k) => ! in_array(mb_strtolower($k), ['poli', 'klinik', 'layanan', 'dan'], true)));
        $kode = '';
        foreach (array_slice($kata, 0, 2) as $k) {
            $kode .= mb_strtoupper(mb_substr($k, 0, 1));
        }

        return $kode ?: 'Q';
    }

    public function location()
    {
        return $this->belongsTo(Location::class, 'id_location', 'id_location');
    }
}
