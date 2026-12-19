<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CustomAccessPermission extends Model
{
    public $timestamps = false;
    protected $table = 'custom_access_permissions';
    protected $primaryKey = 'id_custom_access_permissions';
    protected $guarded = [];
}
