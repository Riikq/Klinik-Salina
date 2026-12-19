<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RawatInap extends Model
{
    protected $table = 'layanan_rawat_inap';

    protected $fillable = [
        'encounter_id',
        'patient_id',
        'id_bed',
        'dpjp_id',
        'diagnosis_masuk',
        'status_inap',
        'tanggal_masuk',
        'tanggal_keluar',
        'catatan_pemulangan',
    ];

    protected function casts(): array
    {
        return [
            'tanggal_masuk' => 'datetime',
            'tanggal_keluar' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function bed(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'id_bed');
    }

    public function dpjp(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dpjp_id');
    }

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class);
    }

    public function cpptEntris(): HasMany
    {
        return $this->hasMany(CpptEntri::class, 'rawat_inap_id')->orderByDesc('waktu_entri');
    }
}
