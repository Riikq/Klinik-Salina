<?php

namespace App\Models;

use App\Support\StatusAntrian;
use Illuminate\Database\Eloquent\Model;

class Antrian extends Model
{
    const RELASI = [
        'pendaftaran.pasien',
        'pendaftaran.appointment',
        'jadwal.healthcareService',
        'jadwal.practitioner',
        'jadwal.location',
    ];

    public $timestamps = false;
    protected $table = 'antrian';
    protected $primaryKey = 'id_antrian';
    protected $guarded = [];
    protected $casts = [
        'status_antrian' => StatusAntrian::class,
        'waktu_ambil' => 'datetime',
        'waktu_selesai' => 'datetime',
    ];

    public function pendaftaran()
    {
        return $this->belongsTo(Pendaftaran::class, 'id_pendaftaran', 'id_pendaftaran');
    }

    public function jadwal()
    {
        return $this->belongsTo(Schedule::class, 'id_jadwal', 'id_jadwal');
    }

    public function riwayat()
    {
        return $this->hasMany(RiwayatAntrian::class, 'id_antrian', 'id_antrian');
    }
}
