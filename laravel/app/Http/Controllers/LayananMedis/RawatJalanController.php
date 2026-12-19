<?php

namespace App\Http\Controllers\LayananMedis;

use App\Http\Controllers\Controller;
use App\Models\Encounter;
use App\Models\EncounterService;
use App\Models\MedicalService;
use App\Models\PatientIssue;
use App\Models\Pendaftaran;
use App\Models\Prescription;
use App\Models\Queue;
use App\Models\SoapNote;
use App\Models\VitalSign;
use App\Support\Audit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RawatJalanController extends Controller
{
    public function selesai(Request $request, int $id): JsonResponse
    {
        $queue = Queue::with('patient')->findOrFail($id);

        $data = $request->validate([
            'subjective' => ['nullable', 'string'],
            'objective' => ['nullable', 'string'],
            'assessment' => ['required', 'string'],
            'plan' => ['required', 'string'],
            'icd10_code' => ['required', 'string', 'max:20'],
            'bps' => ['nullable', 'integer'],
            'bpd' => ['nullable', 'integer'],
            'pulse' => ['nullable', 'integer'],
            'temperature' => ['nullable', 'numeric'],
            'spo2' => ['nullable', 'integer'],
            'prescriptions' => ['nullable', 'array'],
            'prescriptions.*.drug_name' => ['required_with:prescriptions', 'string'],
            'prescriptions.*.dosage' => ['required_with:prescriptions', 'string'],
            'prescriptions.*.frequency' => ['required_with:prescriptions', 'string'],
            'prescriptions.*.quantity' => ['required_with:prescriptions', 'integer', 'min:1'],
            'medical_service_ids' => ['nullable', 'array'],
        ]);

        $actor = $request->attributes->get('actor_user');

        $encounter = DB::transaction(function () use ($queue, $data, $actor) {
            $encounter = Encounter::firstOrCreate(
                ['queue_id' => $queue->id],
                [
                    'patient_id' => $queue->patient_id,
                    'department_id' => $queue->department_id,
                    'provider_id' => $queue->doctor_id ?? $actor?->id ?? 1,
                    'reason' => $queue->visit_reason ?? 'Konsultasi Rawat Jalan',
                    'jenis_encounter' => 'Rawat Jalan',
                    'status' => 'open',
                ]
            );

            if (! empty($data['bps']) || ! empty($data['pulse']) || ! empty($data['temperature'])) {
                VitalSign::create([
                    'encounter_id' => $encounter->id,
                    'patient_id' => $queue->patient_id,
                    'recorded_by' => $actor?->id ?? $encounter->provider_id,
                    'recorded_at' => now(),
                    'bps' => $data['bps'] ?? null,
                    'bpd' => $data['bpd'] ?? null,
                    'pulse' => $data['pulse'] ?? null,
                    'temperature' => $data['temperature'] ?? null,
                    'oxygen_saturation' => $data['spo2'] ?? null,
                ]);
            }

            SoapNote::create([
                'encounter_id' => $encounter->id,
                'provider_id' => $actor?->id ?? $encounter->provider_id,
                'subjective' => $data['subjective'] ?? $queue->visit_reason,
                'objective' => $data['objective'] ?? null,
                'assessment' => $data['assessment'],
                'plan' => $data['plan'],
                'icd10_code' => strtoupper(trim($data['icd10_code'])),
            ]);

            PatientIssue::create([
                'patient_id' => $queue->patient_id,
                'encounter_id' => $encounter->id,
                'type' => 'medical_problem',
                'title' => $data['assessment'],
                'diagnosis_code' => strtoupper(trim($data['icd10_code'])),
                'begdate' => now()->toDateString(),
                'is_active' => true,
            ]);

            foreach ($data['prescriptions'] ?? [] as $rx) {
                Prescription::create([
                    'encounter_id' => $encounter->id,
                    'patient_id' => $queue->patient_id,
                    'provider_id' => $actor?->id ?? $encounter->provider_id,
                    'drug_name' => $rx['drug_name'],
                    'dosage' => $rx['dosage'],
                    'frequency' => $rx['frequency'],
                    'quantity' => (int) $rx['quantity'],
                    'route' => 'Oral',
                    'start_date' => now()->toDateString(),
                ]);
            }

            foreach ($data['medical_service_ids'] ?? [] as $serviceId) {
                $svc = MedicalService::find($serviceId);
                if ($svc) {
                    EncounterService::create([
                        'encounter_id' => $encounter->id,
                        'medical_service_id' => $svc->id,
                        'provider_id' => $actor?->id ?? $encounter->provider_id,
                        'quantity' => 1,
                        'unit_price' => $svc->price,
                        'discount' => 0,
                        'billing_status' => 'unbilled',
                    ]);
                }
            }

            $encounter->update([
                'status' => 'closed',
                'waktu_selesai' => now(),
            ]);

            $queue->update([
                'status' => 'completed',
                'completed_at' => now(),
            ]);

            Pendaftaran::where('queue_id', $queue->id)->update(['status_pendaftaran' => 'selesai']);

            Audit::catat('rawat_jalan', 'selesai_konsultasi', $encounter->id, $actor, null, [
                'queue_code' => $queue->queue_code,
                'icd10' => $data['icd10_code'],
            ]);

            return $encounter;
        });

        return response()->json([
            'message' => 'Konsultasi Rawat Jalan selesai dan tersimpan ke Rekam Medis OpenEMR.',
            'data' => $encounter->fresh(['soapNotes', 'prescriptions', 'encounterServices.service']),
        ]);
    }
}
