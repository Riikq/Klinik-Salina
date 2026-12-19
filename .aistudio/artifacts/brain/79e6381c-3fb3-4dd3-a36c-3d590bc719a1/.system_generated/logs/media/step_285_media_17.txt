<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Schedule extends Model
{
    const UPDATED_AT = null;

    protected $table = 'schedule';
    protected $primaryKey = 'id_jadwal';
    protected $guarded = [];

    public function practitioner()
    {
        return $this->belongsTo(Practitioner::class, 'id_practitioner', 'id_practitioner');
    }

    public function location()
    {
        return $this->belongsTo(Location::class, 'id_location', 'id_location');
    }

    public function healthcareService()
    {
        return $this->belongsTo(HealthcareService::class, 'id_healthcare_service', 'id_healthcare_service');
    }

    public function slots()
    {
        return $this->hasMany(Slot::class, 'id_jadwal', 'id_jadwal');
    }
}
