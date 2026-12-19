<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Referensi OpenEMR: form_soap
class SoapNote extends Model
{
    protected $fillable = [
        'encounter_id',
        'provider_id',
        'subjective',
        'objective',
        'assessment',
        'plan',
        'icd10_code',
    ];

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class);
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'provider_id');
    }
}
