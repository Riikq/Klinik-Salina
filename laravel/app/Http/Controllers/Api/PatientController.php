<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PatientController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));

        $query = Patient::query()->latest();
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('mrn', 'like', "%{$search}%")
                    ->orWhere('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%")
                    ->orWhereRaw("CONCAT(first_name, ' ', last_name) LIKE ?", ["%{$search}%"])
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('national_id', 'like', "%{$search}%");
            });
        }

        $patients = $query->get();

        return response()->json([
            'data' => $patients,
            'total' => $patients->count(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'national_id' => ['nullable', 'string', 'max:32'],
            'dob' => ['required', 'date', 'before_or_equal:today'],
            'gender' => ['required', 'in:male,female,other'],
            'blood_type' => ['nullable', 'string', 'max:5'],
            'phone' => ['required', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'emergency_contact_name' => ['nullable', 'string', 'max:150'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:30'],
            'insurance_provider' => ['nullable', 'string', 'max:120'],
            'insurance_number' => ['nullable', 'string', 'max:80'],
        ], [
            'first_name.required' => 'Nama depan wajib diisi.',
            'last_name.required' => 'Nama belakang wajib diisi.',
            'dob.required' => 'Tanggal lahir wajib diisi.',
            'dob.before_or_equal' => 'Tanggal lahir tidak boleh di masa depan.',
            'gender.in' => 'Jenis kelamin harus male, female, atau other.',
            'phone.required' => 'Nomor telepon wajib diisi.',
        ]);

        $patient = Patient::create($data);

        return response()->json([
            'message' => 'Pasien berhasil didaftarkan.',
            'data' => $patient,
        ], 201);
    }

    public function show(Patient $patient): JsonResponse
    {
        $patient->load([
            'issues' => fn ($q) => $q->where('is_active', true)->latest(),
            'encounters' => fn ($q) => $q->with([
                'department',
                'provider:id,name,specialization',
                'vitalSigns',
                'soapNotes.provider:id,name',
                'issues',
                'prescriptions.provider:id,name',
                'encounterServices.service',
            ])->latest('encounter_date')->limit(10),
        ]);

        return response()->json(['data' => $patient]);
    }

    public function update(Request $request, Patient $patient): JsonResponse
    {
        $data = $request->validate([
            'first_name' => ['sometimes', 'string', 'max:100'],
            'last_name' => ['sometimes', 'string', 'max:100'],
            'national_id' => ['nullable', 'string', 'max:32'],
            'dob' => ['sometimes', 'date', 'before_or_equal:today'],
            'gender' => ['sometimes', 'in:male,female,other'],
            'blood_type' => ['nullable', 'string', 'max:5'],
            'phone' => ['sometimes', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'emergency_contact_name' => ['nullable', 'string', 'max:150'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:30'],
            'insurance_provider' => ['nullable', 'string', 'max:120'],
            'insurance_number' => ['nullable', 'string', 'max:80'],
        ]);

        $patient->update($data);

        return response()->json([
            'message' => 'Data pasien diperbarui.',
            'data' => $patient->fresh(),
        ]);
    }
}
