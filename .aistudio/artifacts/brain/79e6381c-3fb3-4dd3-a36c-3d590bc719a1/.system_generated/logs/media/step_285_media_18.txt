<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RiwayatAntrian extends Model
{
    public $timestamps = false;
    protected $table = 'riwayat_antrian';
    protected $primaryKey = 'id_riwayat';
    protected $guarded = [];
    protected $casts = ['waktu_perubahan' => 'datetime'];
}
