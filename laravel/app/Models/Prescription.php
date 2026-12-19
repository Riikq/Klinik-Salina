<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Referensi OpenEMR: prescriptions
class Prescription extends Model
{
    protected $fillable = [
        'encounter_id',
        'patient_id',
        'provider_id',
        'drug_name',
        'dosage',
        'form',
        'route',
        'frequency',
        'quantity',
        'refills',
        'instructions',
        'start_date',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
        ];
    }

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class);
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'provider_id');
    }
}
