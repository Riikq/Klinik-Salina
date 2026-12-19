<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

// Referensi OpenEMR: patient_data + integrasi Pendaftaran Salina & Pelayanan Medis
class Patient extends Model
{
    protected $fillable = [
        'mrn',
        'national_id',
        'first_name',
        'last_name',
        'dob',
        'gender',
        'blood_type',
        'phone',
        'email',
        'address',
        'emergency_contact_name',
        'emergency_contact_phone',
        'insurance_provider',
        'insurance_number',
    ];

    protected function casts(): array
    {
        return [
            'dob' => 'date:Y-m-d',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Patient $patient) {
            if (empty($patient->mrn)) {
                $patient->mrn = 'MRN-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4));
            }
        });
    }

    public function queues(): HasMany
    {
        return $this->hasMany(Queue::class);
    }

    public function pendaftarans(): HasMany
    {
        return $this->hasMany(Pendaftaran::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function encounters(): HasMany
    {
        return $this->hasMany(Encounter::class);
    }

    public function issues(): HasMany
    {
        return $this->hasMany(PatientIssue::class);
    }

    public function vitalSigns(): HasMany
    {
        return $this->hasMany(VitalSign::class);
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class);
    }

    public function igdTriages(): HasMany
    {
        return $this->hasMany(IgdTriase::class)->orderByDesc('waktu_triase');
    }

    public function rawatInaps(): HasMany
    {
        return $this->hasMany(RawatInap::class)->orderByDesc('tanggal_masuk');
    }

    public function ruangOperasis(): HasMany
    {
        return $this->hasMany(RuangOperasi::class)->orderByDesc('waktu_mulai_rencana');
    }
}
