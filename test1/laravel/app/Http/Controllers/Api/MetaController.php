<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class MetaController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'departments' => Department::where('is_active', true)->orderBy('id')->get(),
            'staff' => User::select(['id', 'name', 'email', 'role', 'specialization', 'license_number', 'department_id'])
                ->orderBy('id')
                ->get(),
            'today' => now()->toDateString(),
        ]);
    }
}
