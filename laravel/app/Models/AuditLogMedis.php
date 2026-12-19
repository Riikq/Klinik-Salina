<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuditLogMedis extends Model
{
    public $timestamps = false;

    protected $table = 'audit_log_medis';

    protected $fillable = [
        'modul',
        'aksi',
        'entitas_id',
        'actor_id',
        'actor_nama',
        'actor_jabatan',
        'before_data',
        'after_data',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'before_data' => 'array',
            'after_data' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
