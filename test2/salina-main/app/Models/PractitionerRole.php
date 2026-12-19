<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PractitionerRole extends Model
{
    public $timestamps = false;
    protected $table = 'practitioner_role';
    protected $primaryKey = 'id_practitioner_role';
    protected $guarded = [];
}
