<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

/** Pasien juga bisa masuk ke Ruang Pasien (token Sanctum). BPJS disimpan di tabel coverage. */
class Patient extends Authenticatable
{
    use HasApiTokens;

    protected $table = 'patient';
    protected $primaryKey = 'id_pasien';
    protected $guarded = [];
    protected $with = ['coverageBpjs'];

    public function getRememberTokenName(): string
    {
        return '';
    }

    /** Database: male/female. Aplikasi/API: laki-laki/perempuan. */
    protected function jenisKelamin(): Attribute
    {
        return Attribute::make(
            get: fn ($v) => ['male' => 'laki-laki', 'female' => 'perempuan'][$v] ?? $v,
            set: fn ($v) => ['laki-laki' => 'male', 'perempuan' => 'female'][$v] ?? $v,
        );
    }

    public function coverageBpjs()
    {
        return $this->hasOne(Coverage::class, 'id_pasien', 'id_pasien')->where('jenis_coverage', Coverage::BPJS);
    }

    public function getNomorBpjsAttribute(): ?string
    {
        return $this->coverageBpjs?->nomor_peserta ?: null;
    }

    public function getUsiaAttribute(): int
    {
        return \Carbon\Carbon::parse($this->tanggal_lahir)->age;
    }

    public function pendaftaran()
    {
        return $this->hasMany(Pendaftaran::class, 'id_pasien', 'id_pasien');
    }

    /** 3273 •••• •••• 0218 */
    public function getNikSamarAttribute(): ?string
    {
        return $this->nik ? substr($this->nik, 0, 4).' •••• •••• '.substr($this->nik, -4) : null;
    }

    public function getNomorTeleponSamarAttribute(): ?string
    {
        $t = $this->nomor_telepon;

        return $t && strlen($t) > 8 ? substr($t, 0, 4).' •••• '.substr($t, -4) : null;
    }

    public function getBpjsSamarAttribute(): ?string
    {
        $n = $this->nomor_bpjs;

        return $n ? substr($n, 0, 4).' •••• ••'.substr($n, -3) : null;
    }
}
