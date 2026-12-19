<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

// Referensi OpenEMR: form_encounter
class Encounter extends Model
{
    protected $fillable = [
        'encounter_number',
        'patient_id',
        'queue_id',
        'department_id',
        'provider_id',
        'location_id',
        'encounter_date',
        'onset_date',
        'reason',
        'jenis_encounter',
        'sensitivity',
        'status',
        'waktu_selesai',
    ];

    protected function casts(): array
    {
        return [
            'encounter_date' => 'datetime',
            'onset_date' => 'date:Y-m-d',
            'waktu_selesai' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Encounter $encounter) {
            if (empty($encounter->encounter_number)) {
                $encounter->encounter_number = 'ENC-' . now()->format('YmdHis') . '-' . strtoupper(Str::random(3));
            }
            if (empty($encounter->encounter_date)) {
                $encounter->encounter_date = now();
            }
        });
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function queue(): BelongsTo
    {
        return $this->belongsTo(Queue::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'provider_id');
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function vitalSigns(): HasMany
    {
        return $this->hasMany(VitalSign::class)->orderByDesc('recorded_at');
    }

    public function soapNotes(): HasMany
    {
        return $this->hasMany(SoapNote::class)->orderByDesc('created_at');
    }

    public function issues(): HasMany
    {
        return $this->hasMany(PatientIssue::class)->orderByDesc('created_at');
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class)->orderByDesc('created_at');
    }

    public function encounterServices(): HasMany
    {
        return $this->hasMany(EncounterService::class);
    }
}
