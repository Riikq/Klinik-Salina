<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Appointment extends Model
{
    /** Status yang masih memakai kuota slot. */
    const AKTIF = ['pending', 'booked', 'arrived', 'fulfilled'];

    const UPDATED_AT = null;

    protected $table = 'appointment';
    protected $primaryKey = 'id_appointment';
    protected $guarded = [];
    protected $casts = ['waktu_mulai' => 'datetime', 'waktu_selesai' => 'datetime'];

    public function slot()
    {
        return $this->belongsTo(Slot::class, 'id_slot', 'id_slot');
    }
}
