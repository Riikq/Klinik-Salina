<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Referensi OpenEMR: form_vitals
class VitalSign extends Model
{
    protected $fillable = [
        'encounter_id',
        'patient_id',
        'recorded_by',
        'recorded_at',
        'bps',
        'bpd',
        'pulse',
        'respiration',
        'temperature',
        'temp_method',
        'oxygen_saturation',
        'weight_kg',
        'height_cm',
        'bmi',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'recorded_at' => 'datetime',
            'temperature' => 'float',
            'weight_kg' => 'float',
            'height_cm' => 'float',
            'bmi' => 'float',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (VitalSign $vital) {
            if ($vital->weight_kg > 0 && $vital->height_cm > 0) {
                $heightM = $vital->height_cm / 100;
                $vital->bmi = round($vital->weight_kg / ($heightM * $heightM), 2);
            } else {
                $vital->bmi = null;
            }
            if (empty($vital->recorded_at)) {
                $vital->recorded_at = now();
            }
        });
    }

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class);
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
