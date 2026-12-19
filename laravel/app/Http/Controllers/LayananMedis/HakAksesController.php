<?php

namespace App\Http\Controllers\LayananMedis;

use App\Http\Controllers\Controller;
use App\Models\AuditLogMedis;
use App\Models\CustomAccessPermission;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HakAksesController extends Controller
{
    public function index(): JsonResponse
    {
        $users = User::with('customPermissions')->orderBy('id')->get()->map(function (User $u) {
            return [
                'id' => $u->id,
                'name' => $u->name,
                'username' => $u->username,
                'email' => $u->email,
                'role' => $u->role,
                'jabatan' => $u->jabatan,
                'status_akun' => $u->status_akun,
                'adalah_manager' => $u->adalahManager(),
                'permissions' => $u->daftarIzin(),
            ];
        });

        return response()->json([
            'data' => $users,
            'available_permissions' => config('salina.permissions'),
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $actor = $request->attributes->get('actor_user');
        if (! $actor || ! $actor->adalahManager()) {
            return response()->json([
                'message' => 'Hanya Manager yang dapat mengubah matriks hak akses pegawai.',
            ], 403);
        }

        $targetUser = User::findOrFail($id);
        $data = $request->validate([
            'permissions' => ['required', 'array'],
            'permissions.*' => ['string'],
        ]);

        $before = $targetUser->daftarIzin();
        $allowedKeys = array_keys(config('salina.permissions', []));
        $selected = array_values(array_intersect($data['permissions'], $allowedKeys));

        CustomAccessPermission::where('user_id', $targetUser->id)->delete();
        foreach ($selected as $perm) {
            CustomAccessPermission::create([
                'user_id' => $targetUser->id,
                'permission' => $perm,
                'is_allowed' => true,
                'granted_by' => $actor->id,
            ]);
        }

        Audit::catat('hak_akses', 'perbarui_izin', $targetUser->id, $actor, $before, $selected);

        return response()->json([
            'message' => "Hak akses {$targetUser->name} berhasil diperbarui.",
            'data' => [
                'id' => $targetUser->id,
                'permissions' => $targetUser->fresh()->daftarIzin(),
            ],
        ]);
    }

    public function auditLog(Request $request): JsonResponse
    {
        $modul = trim((string) $request->query('modul', ''));
        $logs = AuditLogMedis::when($modul !== '', fn ($q) => $q->where('modul', $modul))
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        return response()->json(['data' => $logs]);
    }
}
