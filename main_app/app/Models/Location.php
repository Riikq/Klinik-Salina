<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Location extends Model
{
    const UPDATED_AT = null;

    protected $table = 'location';
    protected $primaryKey = 'id_location';
    protected $guarded = [];
}
