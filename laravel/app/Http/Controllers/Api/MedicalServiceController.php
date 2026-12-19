<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MedicalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MedicalServiceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = MedicalService::query();

        if ($request->filled('category')) {
            $query->where('category', (string) $request->query('category'));
        }

        if ($request->query('active_only', 'true') !== 'false') {
            $query->where('is_active', true);
        }

        $services = $query->orderBy('category')->orderBy('name')->get();

        return response()->json(['data' => $services]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:30', 'unique:medical_services,code'],
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'in:consultation,procedure,laboratory,radiology,nursing'],
            'description' => ['nullable', 'string'],
            'price' => ['required', 'numeric', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
        ], [
            'code.unique' => 'Kode layanan sudah terdaftar.',
            'category.in' => 'Kategori layanan tidak valid.',
            'price.*' => 'Kode, nama layanan, dan tarif tidak negatif wajib diisi.',
        ]);

        $service = MedicalService::create([
            ...$data,
            'code' => strtoupper(trim($data['code'])),
            'is_active' => $data['is_active'] ?? true,
        ]);

        return response()->json([
            'message' => 'Layanan medis berhasil ditambahkan.',
            'data' => $service,
        ], 201);
    }

    public function update(Request $request, MedicalService $medicalService): JsonResponse
    {
        $data = $request->validate([
            'code' => ['sometimes', 'string', 'max:30', 'unique:medical_services,code,' . $medicalService->id],
            'name' => ['sometimes', 'string', 'max:255'],
            'category' => ['sometimes', 'in:consultation,procedure,laboratory,radiology,nursing'],
            'description' => ['nullable', 'string'],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (isset($data['code'])) {
            $data['code'] = strtoupper(trim($data['code']));
        }

        $medicalService->update($data);

        return response()->json([
            'message' => 'Layanan medis diperbarui.',
            'data' => $medicalService->fresh(),
        ]);
    }
}
