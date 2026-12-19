<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuditLogMedis extends Model
{
    public $timestamps = false;
    protected $table = 'audit_log_medis';
    protected $primaryKey = 'id_audit_log_medis';
    protected $guarded = [];
    protected $casts = ['waktu_aktivitas' => 'datetime', 'data_sebelum' => 'array', 'data_sesudah' => 'array'];

    public function pegawai()
    {
        return $this->belongsTo(UserPegawai::class, 'id_users_pegawai', 'id_users_pegawai');
    }
}
