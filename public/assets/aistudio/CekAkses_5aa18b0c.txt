<?php
namespace App\Http\Middleware;

use App\Support\Audit;
use Closure;
use Illuminate\Http\Request;

/** FR-AUD-01: ->middleware('akses:igd') | rawat_jalan | rawat_inap | ruang_operasi | manager */
class CekAkses
{
    public function handle(Request $request, Closure $next, string $modul)
    {
        $u = $request->user();
        $ok = $modul === 'manager' ? $u?->isManager() : $u?->bisa($modul);
        if (!$ok) {
            Audit::catat('ACCESS_DENIED', 'custom_access_permissions', null, null, null, null, null, "403 pada modul $modul (" . $request->path() . ')');
            return response()->json(['status' => 'error', 'message' => 'Anda tidak memiliki izin untuk modul ini.'], 403);
        }
        return $next($request);
    }
}
