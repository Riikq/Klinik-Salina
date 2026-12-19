<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Encounter;
use App\Models\Queue;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EncounterController extends Controller
{
    private function loadRelations(Encounter $encounter): Encounter
    {
        return $encounter->load([
            'patient.issues' => fn ($q) => $q->where('is_active', true),
            'department',
            'provider:id,name,specialization',
            'vitalSigns.recorder:id,name',
            'soapNotes.provider:id,name',
            'issues',
            'prescriptions.provider:id,name',
            'encounterServices.service',
            'encounterServices.provider:id,name',
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'exists:patients,id'],
            'department_id' => ['required', 'exists:departments,id'],
            'provider_id' => ['required', 'exists:users,id'],
            'queue_id' => ['nullable', 'exists:queues,id'],
            'onset_date' => ['nullable', 'date'],
            'reason' => ['nullable', 'string'],
            'sensitivity' => ['nullable', 'in:normal,high'],
        ], [
            'patient_id.*' => 'patient_id yang valid wajib diisi.',
            'department_id.*' => 'department_id yang valid wajib diisi.',
            'provider_id.*' => 'provider_id yang valid wajib diisi.',
        ]);

        if (! empty($data['queue_id'])) {
            $existing = Encounter::where('queue_id', $data['queue_id'])->first();
            if ($existing) {
                return response()->json([
                    'message' => 'Melanjutkan kunjungan yang sedang berjalan.',
                    'data' => $this->loadRelations($existing),
                ]);
            }
        }

        $encounter = DB::transaction(function () use ($data) {
            if (! empty($data['queue_id'])) {
                $queue = Queue::lockForUpdate()->find($data['queue_id']);
                if ($queue) {
                    $queue->update([
                        'status' => 'in_consultation',
                        'called_at' => $queue->called_at ?? now(),
                    ]);
                }
            }

            return Encounter::create([
                'patient_id' => $data['patient_id'],
                'queue_id' => $data['queue_id'] ?? null,
                'department_id' => $data['department_id'],
                'provider_id' => $data['provider_id'],
                'onset_date' => $data['onset_date'] ?? null,
                'reason' => $data['reason'] ?? null,
                'sensitivity' => $data['sensitivity'] ?? 'normal',
                'status' => 'open',
            ]);
        });

        return response()->json([
            'message' => 'Kunjungan medis berhasil dibuat.',
            'data' => $this->loadRelations($encounter),
        ], 201);
    }

    public function show(Encounter $encounter): JsonResponse
    {
        return response()->json([
            'data' => $this->loadRelations($encounter),
        ]);
    }

    public function close(Encounter $encounter): JsonResponse
    {
        DB::transaction(function () use ($encounter) {
            $encounter->update(['status' => 'closed']);
            if ($encounter->queue_id) {
                Queue::where('id', $encounter->queue_id)->update([
                    'status' => 'completed',
                    'completed_at' => now(),
                ]);
            }
        });

        return response()->json([
            'message' => 'Kunjungan ditutup dan antrean ditandai selesai.',
            'data' => $this->loadRelations($encounter->fresh()),
        ]);
    }
}
