<?php

namespace App\Support;

use App\Models\AuditLogMedis;
use App\Models\User;

final class Audit
{
    public static function catat(
        string $modul,
        string $aksi,
        ?int $entitasId,
        ?User $actor,
        mixed $before = null,
        mixed $after = null
    ): AuditLogMedis {
        return AuditLogMedis::create([
            'modul' => $modul,
            'aksi' => $aksi,
            'entitas_id' => $entitasId,
            'actor_id' => $actor?->id,
            'actor_nama' => $actor?->name ?? 'Sistem',
            'actor_jabatan' => $actor?->jabatan ?? ($actor?->role ?? 'Sistem'),
            'before_data' => $before,
            'after_data' => $after,
            'created_at' => now(),
        ]);
    }
}
