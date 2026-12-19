<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** Satu slot = satu pasien (model FHIR). Status: free / busy / busy-unavailable ... */
class Slot extends Model
{
    public $timestamps = false;
    protected $table = 'slot';
    protected $primaryKey = 'id_slot';
    protected $guarded = [];
    protected $casts = ['waktu_mulai' => 'datetime', 'waktu_selesai' => 'datetime'];

    public function jadwal()
    {
        return $this->belongsTo(Schedule::class, 'id_jadwal', 'id_jadwal');
    }

    public function ditutup(): bool
    {
        return in_array($this->status, ['busy-unavailable', 'entered-in-error'], true);
    }

    public function terpakai(): int
    {
        return Appointment::where('id_slot', $this->id_slot)->whereIn('status', Appointment::AKTIF)->count();
    }

    public function sisaKuota(): int
    {
        return $this->ditutup() || $this->terpakai() >= 1 ? 0 : 1;
    }

    public function refreshStatus(): void
    {
        if ($this->ditutup()) {
            return;
        }
        $baru = $this->terpakai() >= 1 ? 'busy' : 'free';
        if ($baru !== $this->status) {
            $this->update(['status' => $baru]);
        }
    }

    /** Slot yang belum lewat, masih kosong, dan jadwalnya aktif. */
    public function scopeBisaDipesan(Builder $q): Builder
    {
        $aktif = "'".implode("','", Appointment::AKTIF)."'";

        return $q->where(fn ($s) => $s->where('slot.status', 'free')->orWhereNull('slot.status'))
            ->where('slot.waktu_selesai', '>', now())
            ->whereRaw("not exists (select 1 from appointment where appointment.id_slot = slot.id_slot and appointment.status in ({$aktif}))")
            ->whereHas('jadwal', fn ($j) => $j->where('status', 'active'));
    }
}
