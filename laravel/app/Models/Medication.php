<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Medication extends Model
{
    protected $fillable = [
        'kode_obat',
        'nama_obat',
        'bentuk_sediaan',
        'kekuatan',
        'rute_default',
        'stok',
        'harga_satuan',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }
}
