<?php

namespace App\Http\Controllers\Salina;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\Pendaftaran;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PortalController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'identitas' => ['required', 'string'],
            'dob' => ['required', 'date'],
        ]);

        $key = trim($data['identitas']);
        $patient = Patient::where('mrn', $key)
            ->whereDate('dob', $data['dob'])
            ->first();

        if (! $patient) {
            $pendaftaran = Pendaftaran::with('patient')
                ->where('kode_pendaftaran', $key)
                ->first();
            if ($pendaftaran && $pendaftaran->patient?->dob?->toDateString() === $data['dob']) {
                $patient = $pendaftaran->patient;
            }
        }

        if (! $patient) {
            return response()->json([
                'message' => 'No. RM / Kode Pendaftaran atau Tanggal Lahir tidak sesuai.',
            ], 401);
        }

        $pendaftarans = Pendaftaran::with(['department', 'doctor:id,name,specialization', 'queue'])
            ->where('patient_id', $patient->id)
            ->orderByDesc('created_at')
            ->get();

        $tasks = Task::where('patient_id', $patient->id)->orderByDesc('created_at')->get();

        return response()->json([
            'data' => [
                'patient' => $patient,
                'pendaftarans' => $pendaftarans,
                'tasks' => $tasks,
            ],
        ]);
    }

    public function ajukanPerubahanData(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'exists:patients,id'],
            'jenis_permintaan' => ['required', 'string', 'max:80'],
            'pesan' => ['required', 'string', 'max:500'],
            'data_perubahan' => ['nullable', 'array'],
        ]);

        $task = Task::create([
            'patient_id' => $data['patient_id'],
            'jenis_permintaan' => $data['jenis_permintaan'],
            'pesan' => $data['pesan'],
            'data_perubahan' => $data['data_perubahan'] ?? null,
            'status' => 'pending',
        ]);

        return response()->json([
            'message' => 'Pengajuan perubahan data berhasil dikirim ke petugas resepsionis.',
            'data' => $task,
        ], 201);
    }
}
