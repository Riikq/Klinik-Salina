<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class UserPegawai extends Authenticatable
{
    use HasApiTokens;

    const UPDATED_AT = null;

    protected $table = 'users_pegawai';
    protected $primaryKey = 'id_users_pegawai';
    protected $guarded = [];
    protected $hidden = ['password_hash'];

    public function getAuthPassword(): string
    {
        return $this->password_hash;
    }

    public function getRememberTokenName(): string
    {
        return '';
    }

    public function izin()
    {
        return $this->hasMany(CustomAccessPermission::class, 'id_users_pegawai', 'id_users_pegawai');
    }

    public function practitioner()
    {
        return $this->belongsTo(Practitioner::class, 'id_practitioner', 'id_practitioner');
    }

    public function aktif(): bool
    {
        return $this->status_akun === 'aktif';
    }

    /** Jabatan (kolom users_pegawai.jabatan) yang otomatis boleh memakai seluruh layar petugas. */
    public function aksesPenuh(): bool
    {
        $jabatan = mb_strtolower(trim((string) $this->jabatan));

        return in_array($jabatan, config('salina.jabatan_akses_penuh', []), true);
    }

    /** Izin dibaca dari tabel custom_access_permissions (kolom kode_permission). */
    public function punyaIzin(string $kode): bool
    {
        return $this->aksesPenuh() || $this->izin()->where('kode_permission', $kode)->exists();
    }
}
