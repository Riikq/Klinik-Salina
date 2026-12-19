<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Pendaftaran extends Model
{
    protected $fillable = [
        'kode_pendaftaran',
        'patient_id',
        'department_id',
        'doctor_id',
        'schedule_id',
        'slot_id',
        'queue_id',
        'tanggal_kunjungan',
        'jam_kunjungan',
        'sumber',
        'status_pendaftaran',
        'keluhan',
        'identitas_sesuai',
        'kunjungan_sesuai',
        'bpjs_aktif',
        'catatan_validasi',
        'validated_at',
        'validated_by',
    ];

    protected function casts(): array
    {
        return [
            'tanggal_kunjungan' => 'date:Y-m-d',
            'identitas_sesuai' => 'boolean',
            'kunjungan_sesuai' => 'boolean',
            'bpjs_aktif' => 'boolean',
            'validated_at' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }

    public function slot(): BelongsTo
    {
        return $this->belongsTo(Slot::class);
    }

    public function queue(): BelongsTo
    {
        return $this->belongsTo(Queue::class);
    }
}
