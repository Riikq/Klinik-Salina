<?php

namespace App\Http\Middleware;

use App\Models\UserPegawai;
use Closure;
use Illuminate\Http\Request;

/** Token pasien tidak boleh dipakai di endpoint pegawai (dan sebaliknya: lihat PastikanPasien). */
class PastikanPegawai
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        if (! $user instanceof UserPegawai) {
            abort(403, 'Endpoint ini khusus petugas klinik.');
        }

        return $next($request);
    }
}
