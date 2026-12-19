<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Encounter extends Model
{
    public $timestamps = false;
    protected $table = 'encounter';
    protected $primaryKey = 'id_encounter';
    protected $guarded = [];
    protected $casts = ['waktu_mulai' => 'datetime', 'waktu_selesai' => 'datetime'];
}
