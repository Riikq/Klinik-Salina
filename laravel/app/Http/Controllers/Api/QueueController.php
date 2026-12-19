<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Queue;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class QueueController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $date = trim((string) $request->query('date', now()->toDateString()));

        $query = Queue::with([
            'patient:id,mrn,first_name,last_name,dob,gender,blood_type',
            'department:id,code,name,is_active',
            'doctor:id,name,specialization',
            'encounter:id,queue_id',
        ])->whereDate('queue_date', $date);

        if ($request->filled('department_id')) {
            $query->where('department_id', (int) $request->query('department_id'));
        }
        if ($request->filled('status')) {
            $query->where('status', (string) $request->query('status'));
        }

        $rows = $query
            ->orderByRaw("CASE WHEN priority = 'urgent' THEN 0 ELSE 1 END")
            ->orderBy('queue_number')
            ->get()
            ->map(function (Queue $queue) {
                $arr = $queue->toArray();
                $arr['encounter_id'] = $queue->encounter?->id;
                unset($arr['encounter']);
                return $arr;
            });

        return response()->json(['data' => $rows]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'exists:patients,id'],
            'department_id' => ['required', 'exists:departments,id'],
            'doctor_id' => ['nullable', 'exists:users,id'],
            'priority' => ['nullable', 'in:normal,urgent'],
            'visit_reason' => ['nullable', 'string', 'max:255'],
            'queue_date' => ['nullable', 'date'],
        ], [
            'patient_id.*' => 'Silakan pilih pasien yang valid.',
            'department_id.*' => 'Silakan pilih poli/departemen yang valid.',
        ]);

        $queueDate = $data['queue_date'] ?? now()->toDateString();

        $queue = DB::transaction(function () use ($data, $queueDate) {
            $department = Department::findOrFail($data['department_id']);

            $lastNumber = Queue::where('department_id', $department->id)
                ->whereDate('queue_date', $queueDate)
                ->lockForUpdate()
                ->max('queue_number') ?? 0;

            $nextNumber = $lastNumber + 1;

            return Queue::create([
                'patient_id' => $data['patient_id'],
                'department_id' => $department->id,
                'doctor_id' => $data['doctor_id'] ?? null,
                'queue_date' => $queueDate,
                'queue_number' => $nextNumber,
                'queue_code' => sprintf('%s-%03d', $department->code, $nextNumber),
                'priority' => $data['priority'] ?? 'normal',
                'status' => 'waiting',
                'visit_reason' => $data['visit_reason'] ?? null,
            ]);
        });

        $queue->load([
            'patient:id,mrn,first_name,last_name,dob,gender,blood_type',
            'department:id,code,name,is_active',
            'doctor:id,name,specialization',
        ]);

        return response()->json([
            'message' => "Pasien masuk antrean ({$queue->queue_code}).",
            'data' => $queue,
        ], 201);
    }

    public function callNext(Request $request): JsonResponse
    {
        $data = $request->validate([
            'department_id' => ['required', 'exists:departments,id'],
        ], [
            'department_id.*' => 'department_id yang valid wajib diisi.',
        ]);

        $next = DB::transaction(function () use ($data) {
            $candidate = Queue::where('department_id', $data['department_id'])
                ->whereDate('queue_date', now()->toDateString())
                ->where('status', 'waiting')
                ->whereDoesntHave('pendaftaran', fn ($q) => $q->where('status_pendaftaran', 'menunggu'))
                ->orderByRaw("CASE WHEN priority = 'urgent' THEN 0 ELSE 1 END")
                ->orderBy('queue_number')
                ->lockForUpdate()
                ->first();

            if (! $candidate) {
                return null;
            }

            $candidate->update([
                'status' => 'called',
                'called_at' => now(),
            ]);

            \App\Models\Pendaftaran::where('queue_id', $candidate->id)
                ->update(['status_pendaftaran' => 'dipanggil']);

            return $candidate;
        });

        if (! $next) {
            return response()->json([
                'message' => 'Tidak ada pasien menunggu pada poli ini.',
            ], 404);
        }

        $next->load([
            'patient:id,mrn,first_name,last_name,dob,gender,blood_type',
            'department:id,code,name,is_active',
            'doctor:id,name,specialization',
        ]);

        return response()->json([
            'message' => "Memanggil nomor antrean {$next->queue_code}.",
            'data' => $next,
        ]);
    }

    public function updateStatus(Request $request, Queue $queue): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:waiting,called,in_consultation,completed,cancelled,no_show'],
        ], [
            'status.*' => 'Status antrean tidak valid.',
        ]);

        $updates = ['status' => $data['status']];
        if ($data['status'] === 'called' && ! $queue->called_at) {
            $updates['called_at'] = now();
        }
        if ($data['status'] === 'completed') {
            $updates['completed_at'] = now();
        }

        $queue->update($updates);
        $queue->load([
            'patient:id,mrn,first_name,last_name,dob,gender,blood_type',
            'department:id,code,name,is_active',
            'doctor:id,name,specialization',
        ]);

        return response()->json([
            'message' => 'Status antrean diperbarui.',
            'data' => $queue,
        ]);
    }
}
