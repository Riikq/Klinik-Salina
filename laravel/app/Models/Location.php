<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Location extends Model
{
    protected $fillable = [
        'nama_lokasi',
        'jenis_lokasi',
        'alamat',
        'status',
    ];

    public function bedStatus(): HasOne
    {
        return $this->hasOne(BedStatus::class, 'id_location');
    }
}
