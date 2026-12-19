<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Practitioner extends Model
{
    protected $table = 'practitioner';
    protected $primaryKey = 'id_practitioner';
    protected $guarded = [];

    public function role()
    {
        return $this->hasOne(PractitionerRole::class, 'id_practitioner', 'id_practitioner');
    }
}
