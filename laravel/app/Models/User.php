<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use Notifiable;

    protected $fillable = [
        'name',
        'username',
        'email',
        'password',
        'role',
        'jabatan',
        'specialization',
        'license_number',
        'department_id',
        'status_akun',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function encounters(): HasMany
    {
        return $this->hasMany(Encounter::class, 'provider_id');
    }

    public function customPermissions(): HasMany
    {
        return $this->hasMany(CustomAccessPermission::class);
    }

    public function adalahManager(): bool
    {
        return in_array($this->role, ['admin', 'manager'], true)
            || str_contains(strtolower((string) $this->jabatan), 'manager');
    }

    public function daftarIzin(): array
    {
        if ($this->adalahManager()) {
            return array_keys(config('salina.permissions', []));
        }

        return $this->customPermissions()
            ->where('is_allowed', true)
            ->pluck('permission')
            ->all();
    }

    public function punyaAkses(string $permission): bool
    {
        if ($this->adalahManager()) {
            return true;
        }

        return $this->customPermissions()
            ->where('permission', $permission)
            ->where('is_allowed', true)
            ->exists();
    }
}
