<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Dipakai untuk pengajuan perubahan data dari pasien (nama_tugas = PERUBAHAN_DATA). */
class Task extends Model
{
    const PERUBAHAN_DATA = 'Permintaan perubahan data pasien';

    const UPDATED_AT = null;

    protected $table = 'task';
    protected $primaryKey = 'id_task';
    protected $guarded = [];
    protected $casts = ['created_at' => 'datetime', 'tanggal_selesai' => 'datetime'];
}
