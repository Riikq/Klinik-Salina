<?php

namespace App\Http\Middleware;

use App\Models\UserPegawai;
use Closure;
use Illuminate\Http\Request;

/** Pemakaian: CekIzin::class.':antrian.kelola' */
class CekIzin
{
    public function handle(Request $request, Closure $next, string ...$izin)
    {
        $user = $request->user();

        if (! $user instanceof UserPegawai || ! $user->aktif()) {
            abort(403, 'Akun tidak aktif.');
        }

        foreach ($izin as $kode) {
            if (! $user->punyaIzin($kode)) {
                abort(403, "Anda tidak memiliki izin: {$kode}.");
            }
        }

        return $next($request);
    }
}
