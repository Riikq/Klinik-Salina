<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Encounter;
use App\Models\Patient;
use App\Models\PatientIssue;
use App\Models\Prescription;
use App\Models\SoapNote;
use App\Models\VitalSign;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MedicalRecordController extends Controller
{
    public function patientChart(Patient $patient): JsonResponse
    {
        $patient->load([
            'issues' => fn ($q) => $q->orderByDesc('is_active')->latest(),
            'vitalSigns' => fn ($q) => $q->with('recorder:id,name')->orderByDesc('recorded_at')->limit(15),
            'prescriptions' => fn ($q) => $q->with('provider:id,name')->orderByDesc('start_date')->latest()->limit(25),
            'encounters' => fn ($q) => $q->with([
                'department',
                'provider:id,name,specialization',
                'vitalSigns.recorder:id,name',
                'soapNotes.provider:id,name',
                'issues',
                'prescriptions.provider:id,name',
                'encounterServices.service',
            ])->orderByDesc('encounter_date'),
            'igdTriages.petugas:id,name,jabatan',
            'rawatInaps' => fn ($q) => $q->with([
                'bed:id,nama_lokasi',
                'dpjp:id,name,specialization',
                'cpptEntris.penulis:id,name,jabatan',
            ]),
            'ruangOperasis' => fn ($q) => $q->with([
                'ruangOperasi:id,nama_lokasi',
                'dokterBedah:id,name,specialization',
            ]),
        ]);

        return response()->json(['data' => $patient]);
    }

    public function storeIssue(Request $request, Patient $patient): JsonResponse
    {
        $data = $request->validate([
            'encounter_id' => ['nullable', 'exists:encounters,id'],
            'type' => ['required', 'in:medical_problem,allergy,medication,surgery'],
            'title' => ['required', 'string', 'max:255'],
            'diagnosis_code' => ['nullable', 'string', 'max:20'],
            'begdate' => ['nullable', 'date'],
            'enddate' => ['nullable', 'date'],
            'severity' => ['nullable', 'in:mild,moderate,severe'],
            'reaction' => ['nullable', 'string', 'max:255'],
            'comments' => ['nullable', 'string'],
            'is_active' => ['nullable', 'boolean'],
        ], [
            'type.*' => 'Jenis dan judul riwayat medis wajib diisi.',
            'title.*' => 'Jenis dan judul riwayat medis wajib diisi.',
        ]);

        $issue = PatientIssue::create([
            'patient_id' => $patient->id,
            'encounter_id' => $data['encounter_id'] ?? null,
            'type' => $data['type'],
            'title' => $data['title'],
            'diagnosis_code' => $data['diagnosis_code'] ?? null,
            'begdate' => $data['begdate'] ?? now()->toDateString(),
            'enddate' => $data['enddate'] ?? null,
            'severity' => $data['severity'] ?? null,
            'reaction' => $data['reaction'] ?? null,
            'comments' => $data['comments'] ?? null,
            'is_active' => $data['is_active'] ?? true,
        ]);

        return response()->json([
            'message' => 'Riwayat medis pasien ditambahkan.',
            'data' => $issue,
        ], 201);
    }

    public function updateIssue(Request $request, PatientIssue $issue): JsonResponse
    {
        $data = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'enddate' => ['nullable', 'date'],
            'comments' => ['nullable', 'string'],
            'severity' => ['nullable', 'in:mild,moderate,severe'],
        ]);

        $issue->update($data);

        return response()->json([
            'message' => 'Riwayat medis diperbarui.',
            'data' => $issue->fresh(),
        ]);
    }

    public function storeVitals(Request $request, Encounter $encounter): JsonResponse
    {
        $data = $request->validate([
            'recorded_by' => ['nullable', 'exists:users,id'],
            'bps' => ['nullable', 'integer', 'min:40', 'max:300'],
            'bpd' => ['nullable', 'integer', 'min:20', 'max:200'],
            'pulse' => ['nullable', 'integer', 'min:20', 'max:250'],
            'respiration' => ['nullable', 'integer', 'min:5', 'max:80'],
            'temperature' => ['nullable', 'numeric', 'min:30', 'max:45'],
            'temp_method' => ['nullable', 'string', 'max:30'],
            'oxygen_saturation' => ['nullable', 'integer', 'min:40', 'max:100'],
            'weight_kg' => ['nullable', 'numeric', 'min:0.5', 'max:400'],
            'height_cm' => ['nullable', 'numeric', 'min:20', 'max:260'],
            'notes' => ['nullable', 'string'],
        ]);

        $vital = VitalSign::create([
            ...$data,
            'encounter_id' => $encounter->id,
            'patient_id' => $encounter->patient_id,
            'recorded_by' => $data['recorded_by'] ?? $encounter->provider_id,
            'recorded_at' => now(),
        ]);

        return response()->json([
            'message' => 'Tanda vital berhasil dicatat.',
            'data' => $vital,
        ], 201);
    }

    public function storeSoap(Request $request, Encounter $encounter): JsonResponse
    {
        $data = $request->validate([
            'provider_id' => ['nullable', 'exists:users,id'],
            'subjective' => ['nullable', 'string'],
            'objective' => ['nullable', 'string'],
            'assessment' => ['nullable', 'string'],
            'plan' => ['nullable', 'string'],
            'icd10_code' => ['nullable', 'string', 'max:20'],
        ]);

        if (
            empty(trim((string) ($data['subjective'] ?? ''))) &&
            empty(trim((string) ($data['objective'] ?? ''))) &&
            empty(trim((string) ($data['assessment'] ?? ''))) &&
            empty(trim((string) ($data['plan'] ?? '')))
        ) {
            return response()->json([
                'message' => 'Isi minimal satu bagian SOAP sebelum menyimpan.',
            ], 422);
        }

        $soap = SoapNote::create([
            'encounter_id' => $encounter->id,
            'provider_id' => $data['provider_id'] ?? $encounter->provider_id,
            'subjective' => $data['subjective'] ?? null,
            'objective' => $data['objective'] ?? null,
            'assessment' => $data['assessment'] ?? null,
            'plan' => $data['plan'] ?? null,
            'icd10_code' => isset($data['icd10_code']) ? strtoupper(trim($data['icd10_code'])) : null,
        ]);

        return response()->json([
            'message' => 'Catatan SOAP berhasil disimpan.',
            'data' => $soap,
        ], 201);
    }

    public function storePrescription(Request $request, Encounter $encounter): JsonResponse
    {
        $data = $request->validate([
            'provider_id' => ['nullable', 'exists:users,id'],
            'drug_name' => ['required', 'string', 'max:255'],
            'dosage' => ['required', 'string', 'max:80'],
            'form' => ['nullable', 'string', 'max:60'],
            'route' => ['nullable', 'string', 'max:60'],
            'frequency' => ['required', 'string', 'max:100'],
            'quantity' => ['required', 'integer', 'min:1'],
            'refills' => ['nullable', 'integer', 'min:0'],
            'instructions' => ['nullable', 'string'],
            'start_date' => ['nullable', 'date'],
        ], [
            'drug_name.required' => 'Nama obat, dosis, aturan pakai, dan jumlah (>= 1) wajib diisi.',
            'dosage.required' => 'Nama obat, dosis, aturan pakai, dan jumlah (>= 1) wajib diisi.',
            'frequency.required' => 'Nama obat, dosis, aturan pakai, dan jumlah (>= 1) wajib diisi.',
            'quantity.*' => 'Nama obat, dosis, aturan pakai, dan jumlah (>= 1) wajib diisi.',
        ]);

        $rx = Prescription::create([
            'encounter_id' => $encounter->id,
            'patient_id' => $encounter->patient_id,
            'provider_id' => $data['provider_id'] ?? $encounter->provider_id,
            'drug_name' => $data['drug_name'],
            'dosage' => $data['dosage'],
            'form' => $data['form'] ?? null,
            'route' => $data['route'] ?? 'Oral',
            'frequency' => $data['frequency'],
            'quantity' => $data['quantity'],
            'refills' => $data['refills'] ?? 0,
            'instructions' => $data['instructions'] ?? null,
            'start_date' => $data['start_date'] ?? now()->toDateString(),
        ]);

        return response()->json([
            'message' => 'Resep obat ditambahkan.',
            'data' => $rx,
        ], 201);
    }
}
