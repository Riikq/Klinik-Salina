<?php

namespace App\Models;

use App\Support\StatusPendaftaran;
use Illuminate\Database\Eloquent\Model;

class Pendaftaran extends Model
{
    const RELASI = [
        'pasien',
        'appointment',
        'antrian',
        'jadwal.healthcareService',
        'jadwal.practitioner',
        'jadwal.location',
        'logValidasi.pegawai',
    ];

    public $timestamps = false;
    protected $table = 'pendaftaran';
    protected $primaryKey = 'id_pendaftaran';
    protected $guarded = [];
    protected $casts = [
        'status_pendaftaran' => StatusPendaftaran::class,
        'waktu_daftar' => 'datetime',
        'waktu_batal' => 'datetime',
    ];

    public function pasien()
    {
        return $this->belongsTo(Patient::class, 'id_pasien', 'id_pasien');
    }

    public function jadwal()
    {
        return $this->belongsTo(Schedule::class, 'id_jadwal', 'id_jadwal');
    }

    public function appointment()
    {
        return $this->belongsTo(Appointment::class, 'id_appointment', 'id_appointment');
    }

    public function antrian()
    {
        return $this->hasOne(Antrian::class, 'id_pendaftaran', 'id_pendaftaran');
    }

    /** Bukti validasi/check-in dicatat di audit_log_medis. */
    public function logValidasi()
    {
        return $this->hasOne(AuditLogMedis::class, 'id_record', 'id_pendaftaran')
            ->where('nama_tabel', 'pendaftaran')->where('jenis_aktivitas', 'validasi_pendaftaran');
    }

    public function getWaktuCheckinAttribute()
    {
        return $this->logValidasi?->waktu_aktivitas;
    }

    public function getPemvalidasiAttribute(): ?UserPegawai
    {
        return $this->logValidasi?->pegawai;
    }
}
