<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Referensi OpenEMR: lists + issue_encounter
class PatientIssue extends Model
{
    protected $fillable = [
        'patient_id',
        'encounter_id',
        'type',
        'title',
        'diagnosis_code',
        'begdate',
        'enddate',
        'severity',
        'reaction',
        'comments',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'begdate' => 'date:Y-m-d',
            'enddate' => 'date:Y-m-d',
            'is_active' => 'boolean',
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
}
