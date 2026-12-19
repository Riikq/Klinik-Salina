<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CpptEntri extends Model
{
    protected $table = 'cppt_entri';

    protected $fillable = [
        'rawat_inap_id',
        'penulis_id',
        'profesi',
        'subjektif',
        'objektif',
        'asesmen',
        'plan',
        'waktu_entri',
    ];

    protected function casts(): array
    {
        return [
            'waktu_entri' => 'datetime',
        ];
    }

    public function rawatInap(): BelongsTo
    {
        return $this->belongsTo(RawatInap::class, 'rawat_inap_id');
    }

    public function penulis(): BelongsTo
    {
        return $this->belongsTo(User::class, 'penulis_id');
    }
}
