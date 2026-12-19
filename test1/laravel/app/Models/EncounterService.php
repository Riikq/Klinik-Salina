<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EncounterService extends Model
{
    protected $fillable = [
        'encounter_id',
        'medical_service_id',
        'provider_id',
        'quantity',
        'unit_price',
        'discount',
        'total_price',
        'clinical_notes',
        'billing_status',
    ];

    protected function casts(): array
    {
        return [
            'unit_price' => 'float',
            'discount' => 'float',
            'total_price' => 'float',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (EncounterService $item) {
            $gross = max(1, (int) $item->quantity) * (float) $item->unit_price;
            $item->total_price = max(0, $gross - max(0, (float) $item->discount));
        });
    }

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(MedicalService::class, 'medical_service_id');
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'provider_id');
    }
}
