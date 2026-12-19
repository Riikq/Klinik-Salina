<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RuangOperasi extends Model
{
    protected $table = 'layanan_ruang_operasi';

    protected $fillable = [
        'encounter_id',
        'patient_id',
        'id_ruang_operasi',
        'dokter_bedah_id',
        'nama_tindakan',
        'jenis_operasi',
        'waktu_mulai_rencana',
        'waktu_selesai_rencana',
        'status_operasi',
        'surgical_safety_verified',
        'verified_by',
        'verified_at',
        'laporan_operasi',
        'alasan_batal',
    ];

    protected function casts(): array
    {
        return [
            'waktu_mulai_rencana' => 'datetime',
            'waktu_selesai_rencana' => 'datetime',
            'surgical_safety_verified' => 'boolean',
            'verified_at' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function ruangOperasi(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'id_ruang_operasi');
    }

    public function dokterBedah(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dokter_bedah_id');
    }
}
