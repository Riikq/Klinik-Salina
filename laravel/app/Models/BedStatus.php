<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BedStatus extends Model
{
    protected $table = 'lm_bed_status';

    protected $fillable = [
        'id_location',
        'status_bed',
    ];

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'id_location');
    }
}
