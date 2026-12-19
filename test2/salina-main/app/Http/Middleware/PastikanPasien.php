<?php

namespace App\Http\Middleware;

use App\Models\Patient;
use Closure;
use Illuminate\Http\Request;

class PastikanPasien
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        if (! $user instanceof Patient || $user->status !== 'active') {
            abort(403, 'Endpoint ini khusus pasien.');
        }

        return $next($request);
    }
}
