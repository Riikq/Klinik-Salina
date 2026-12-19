<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IgdTriase extends Model
{
    protected $table = 'layanan_igd_triase';

    protected $fillable = [
        'encounter_id',
        'patient_id',
        'location_id',
        'kategori',
        'kategori_saran',
        'override',
        'alasan_override',
        'penentu_klinis',
        'keluhan_utama',
        'tekanan_darah',
        'frekuensi_nadi',
        'frekuensi_napas',
        'suhu_tubuh',
        'spo2',
        'skor_gcs',
        'disposisi',
        'petugas_id',
        'waktu_triase',
    ];

    protected function casts(): array
    {
        return [
            'override' => 'boolean',
            'waktu_triase' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class);
    }

    public function petugas(): BelongsTo
    {
        return $this->belongsTo(User::class, 'petugas_id');
    }
}
