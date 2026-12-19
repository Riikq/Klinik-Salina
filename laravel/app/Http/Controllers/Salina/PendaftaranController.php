<?php

namespace App\Http\Controllers\Salina;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Patient;
use App\Models\Pendaftaran;
use App\Models\Queue;
use App\Models\RiwayatAntrian;
use App\Models\Schedule;
use App\Models\Slot;
use App\Support\Audit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PendaftaranController extends Controller
{
    public function verifikasiPasien(Request $request): JsonResponse
    {
        $data = $request->validate([
            'identitas' => ['required', 'string'],
            'dob' => ['required', 'date'],
        ]);

        $key = trim($data['identitas']);
        $patient = Patient::where(fn ($q) => $q->where('mrn', $key)->orWhere('national_id', $key))
            ->whereDate('dob', $data['dob'])
            ->first();

        if (! $patient) {
            return response()->json([
                'message' => 'Data pasien tidak ditemukan atau tanggal lahir tidak cocok.',
            ], 404);
        }

        return response()->json(['data' => $patient]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'department_id' => ['required', 'exists:departments,id'],
            'schedule_id' => ['nullable', 'exists:schedules,id'],
            'slot_id' => ['nullable', 'exists:slots,id'],
            'patient_id' => ['nullable', 'exists:patients,id'],
            'sumber' => ['nullable', 'in:online,offline'],
            'keluhan' => ['nullable', 'string', 'max:255'],
            'patient.first_name' => ['required_without:patient_id', 'string', 'max:100'],
            'patient.last_name' => ['required_without:patient_id', 'string', 'max:100'],
            'patient.dob' => ['required_without:patient_id', 'date'],
            'patient.gender' => ['required_without:patient_id', 'in:male,female,other'],
            'patient.national_id' => ['nullable', 'string', 'max:32'],
            'patient.phone' => ['nullable', 'string', 'max:30'],
            'patient.insurance_provider' => ['nullable', 'string', 'max:100'],
            'patient.insurance_number' => ['nullable', 'string', 'max:80'],
        ]);

        $result = DB::transaction(function () use ($data) {
            $dept = Department::findOrFail($data['department_id']);
            $schedule = ! empty($data['schedule_id']) ? Schedule::findOrFail($data['schedule_id']) : null;
            $slot = ! empty($data['slot_id']) ? Slot::lockForUpdate()->findOrFail($data['slot_id']) : null;

            if ($slot && $slot->status !== 'free') {
                abort(422, 'Slot waktu yang dipilih sudah terisi.');
            }

            if (! empty($data['patient_id'])) {
                $patient = Patient::findOrFail($data['patient_id']);
            } else {
                $p = $data['patient'];
                $patient = Patient::create([
                    'national_id' => $p['national_id'] ?? null,
                    'first_name' => $p['first_name'],
                    'last_name' => $p['last_name'],
                    'dob' => $p['dob'],
                    'gender' => $p['gender'],
                    'phone' => $p['phone'] ?? null,
                    'insurance_provider' => $p['insurance_provider'] ?? 'Umum / Mandiri',
                    'insurance_number' => $p['insurance_number'] ?? null,
                ]);
            }

            $tanggal = $schedule?->schedule_date?->toDateString() ?? now()->toDateString();
            $sumber = $data['sumber'] ?? 'online';

            $lastNumber = Queue::where('department_id', $dept->id)
                ->whereDate('queue_date', $tanggal)
                ->lockForUpdate()
                ->max('queue_number') ?? 0;
            $nextNumber = $lastNumber + 1;

            $queue = Queue::create([
                'patient_id' => $patient->id,
                'department_id' => $dept->id,
                'doctor_id' => $schedule?->doctor_id,
                'queue_date' => $tanggal,
                'queue_number' => $nextNumber,
                'queue_code' => sprintf('%s-%03d', $dept->code, $nextNumber),
                'priority' => 'normal',
                'status' => 'waiting',
                'visit_reason' => $data['keluhan'] ?? null,
            ]);

            if ($slot) {
                $slot->update(['status' => 'busy']);
            }

            $kode = sprintf('SLN-%s-%03d', now()->format('dmy'), Pendaftaran::count() + 1);
            $pendaftaran = Pendaftaran::create([
                'kode_pendaftaran' => $kode,
                'patient_id' => $patient->id,
                'department_id' => $dept->id,
                'doctor_id' => $schedule?->doctor_id,
                'schedule_id' => $schedule?->id,
                'slot_id' => $slot?->id,
                'queue_id' => $queue->id,
                'tanggal_kunjungan' => $tanggal,
                'jam_kunjungan' => $slot ? substr($slot->start_time, 0, 5) : now()->format('H:i'),
                'sumber' => $sumber,
                'status_pendaftaran' => $sumber === 'offline' ? 'tervalidasi' : 'menunggu',
                'keluhan' => $data['keluhan'] ?? null,
                'identitas_sesuai' => $sumber === 'offline',
                'kunjungan_sesuai' => $sumber === 'offline',
                'validated_at' => $sumber === 'offline' ? now() : null,
            ]);

            RiwayatAntrian::create([
                'queue_id' => $queue->id,
                'aksi' => 'daftar',
                'status_sebelum' => null,
                'status_sesudah' => $pendaftaran->status_pendaftaran,
                'catatan' => "Pendaftaran {$sumber} ({$kode})",
                'created_at' => now(),
            ]);

            return $pendaftaran->load(['patient', 'department', 'doctor:id,name,specialization', 'queue']);
        });

        return response()->json([
            'message' => "Pendaftaran berhasil dibuat ({$result->kode_pendaftaran}).",
            'data' => $result,
        ], 201);
    }

    public function cari(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $tanggal = $request->query('tanggal', now()->toDateString());

        $rows = Pendaftaran::with(['patient', 'department', 'doctor:id,name,specialization', 'queue'])
            ->whereDate('tanggal_kunjungan', $tanggal)
            ->when($q !== '', function ($query) use ($q) {
                $query->where(function ($sub) use ($q) {
                    $sub->where('kode_pendaftaran', 'like', "%{$q}%")
                        ->orWhereHas('queue', fn ($qq) => $qq->where('queue_code', 'like', "%{$q}%"))
                        ->orWhereHas('patient', fn ($qp) => $qp
                            ->where('mrn', 'like', "%{$q}%")
                            ->orWhere('national_id', 'like', "%{$q}%")
                            ->orWhere('first_name', 'like', "%{$q}%")
                            ->orWhere('last_name', 'like', "%{$q}%"));
                });
            })
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['data' => $rows]);
    }

    public function validasi(Request $request, int $id): JsonResponse
    {
        $pendaftaran = Pendaftaran::with('queue')->findOrFail($id);
        $data = $request->validate([
            'identitas_sesuai' => ['required', 'boolean'],
            'kunjungan_sesuai' => ['required', 'boolean'],
            'bpjs_aktif' => ['nullable', 'boolean'],
            'catatan_validasi' => ['nullable', 'string', 'max:255'],
        ]);

        if (! $data['identitas_sesuai'] || ! $data['kunjungan_sesuai']) {
            return response()->json([
                'message' => 'Identitas dan kesesuaian kunjungan wajib terverifikasi sebelum check-in.',
            ], 422);
        }

        $actor = $request->attributes->get('actor_user');
        $before = $pendaftaran->toArray();

        $pendaftaran->update([
            'status_pendaftaran' => 'tervalidasi',
            'identitas_sesuai' => true,
            'kunjungan_sesuai' => true,
            'bpjs_aktif' => (bool) ($data['bpjs_aktif'] ?? false),
            'catatan_validasi' => $data['catatan_validasi'] ?? null,
            'validated_at' => now(),
            'validated_by' => $actor?->id,
        ]);

        if ($pendaftaran->queue_id) {
            RiwayatAntrian::create([
                'queue_id' => $pendaftaran->queue_id,
                'aksi' => 'validasi_checkin',
                'status_sebelum' => $before['status_pendaftaran'],
                'status_sesudah' => 'tervalidasi',
                'actor_id' => $actor?->id,
                'catatan' => $data['catatan_validasi'] ?? 'Check-in resepsionis tervalidasi',
                'created_at' => now(),
            ]);
        }

        Audit::catat('pendaftaran', 'validasi_checkin', $pendaftaran->id, $actor, $before, $pendaftaran->fresh()->toArray());

        return response()->json([
            'message' => "Check-in pendaftaran {$pendaftaran->kode_pendaftaran} berhasil divalidasi.",
            'data' => $pendaftaran->fresh(['patient', 'department', 'queue']),
        ]);
    }
}
