<?php
namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\HasApiTokens;

/** Akun login = tabel users_pegawai (ERD). Kolom password_hash, tanpa remember_token. */
class Pegawai extends Authenticatable
{
    use HasApiTokens;

    protected $table = 'users_pegawai';
    protected $primaryKey = 'id_users_pegawai';
    public $timestamps = false;
    protected $guarded = [];
    protected $hidden = ['password_hash'];
    private ?array $cacheIzin = null;

    public function getAuthPassword() { return $this->password_hash; }
    public function getRememberTokenName() { return ''; }

    public function daftarIzin(): array
    {
        return $this->cacheIzin ??= DB::table('custom_access_permissions')->where('id_users_pegawai', $this->id_users_pegawai)->get()->all();
    }
    public function isManager(): bool { return stripos((string) $this->jabatan, 'manager') !== false; }
    public function bisa(string $modul): bool
    {
        if ($this->isManager()) return true;
        foreach ($this->daftarIzin() as $r) if (strtolower((string) $r->modul) === $modul) return true;
        return false;
    }
    public function bolehValidasi(): bool
    {
        if ($this->isManager()) return true;
        foreach ($this->daftarIzin() as $r) if (strtolower((string) $r->modul) === 'ruang_operasi' && stripos((string) $r->jenis_akses, 'validasi') !== false) return true;
        return false;
    }
    /** @return string[] modul yang boleh diakses */
    public function modul(): array { return array_values(array_filter(['igd', 'rawat_jalan', 'rawat_inap', 'ruang_operasi'], fn ($m) => $this->bisa($m))); }
}
