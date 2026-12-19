<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Location;
use App\Models\Medication;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class MetaController extends Controller
{
    public function index(): JsonResponse
    {
        $staff = User::with('customPermissions')
            ->where('status_akun', 'aktif')
            ->orderBy('id')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'username' => $u->username,
                'email' => $u->email,
                'role' => $u->role,
                'jabatan' => $u->jabatan,
                'specialization' => $u->specialization,
                'license_number' => $u->license_number,
                'department_id' => $u->department_id,
                'status_akun' => $u->status_akun,
                'permissions' => $u->daftarIzin(),
            ]);

        return response()->json([
            'departments' => Department::where('is_active', true)->orderBy('id')->get(),
            'locations' => Location::where('status', 'active')->orderBy('id')->get(),
            'medications' => Medication::where('is_active', true)->orderBy('nama_obat')->get(),
            'staff' => $staff,
            'today' => now()->toDateString(),
        ]);
    }
}
