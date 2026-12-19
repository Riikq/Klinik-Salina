<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CekAkses
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = $request->user();

        if (! $user && $request->header('X-Staff-Id')) {
            $user = User::find((int) $request->header('X-Staff-Id'));
        }

        if (! $user) {
            return response()->json([
                'message' => 'Identitas petugas tidak ditemukan.',
            ], 401);
        }

        if ($user->status_akun !== 'aktif') {
            return response()->json([
                'message' => 'Akun petugas tidak aktif.',
            ], 403);
        }

        if (! $user->punyaAkses($permission)) {
            return response()->json([
                'message' => "Akses ditolak: akun Anda tidak memiliki izin modul {$permission}.",
            ], 403);
        }

        $request->attributes->set('actor_user', $user);

        return $next($request);
    }
}
