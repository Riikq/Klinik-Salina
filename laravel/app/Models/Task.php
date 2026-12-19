<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    protected $fillable = [
        'patient_id',
        'jenis_permintaan',
        'pesan',
        'data_perubahan',
        'status',
        'handled_by',
        'catatan_petugas',
    ];

    protected function casts(): array
    {
        return [
            'data_perubahan' => 'array',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }
}
