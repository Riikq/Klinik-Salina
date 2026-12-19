<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Coverage extends Model
{
    const BPJS = 'BPJS';

    public $timestamps = false;
    protected $table = 'coverage';
    protected $primaryKey = 'id_coverage';
    protected $guarded = [];
}
