<?php

namespace App\Http\Controllers\LayananMedis;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Encounter;
use App\Models\PatientIssue;
use App\Models\RuangOperasi;
use App\Support\Audit;
use App\Support\Enum;
use App\Support\Jadwal;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RuangOperasiController extends Controller
{
    public function index(): JsonResponse
    {
        $rows = RuangOperasi::with([
            'patient:id,mrn,first_name,last_name,dob,gender',
            'ruangOperasi:id,nama_lokasi',
            'dokterBedah:id,name,specialization',
        ])->orderBy('waktu_mulai_rencana')->get();

        return response()->json(['data' => $rows]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'exists:patients,id'],
            'id_ruang_operasi' => ['required', 'exists:locations,id'],
            'dokter_bedah_id' => ['required', 'exists:users,id'],
            'nama_tindakan' => ['required', 'string', 'max:200'],
            'jenis_operasi' => ['required', 'in:Elektif,Cito'],
            'waktu_mulai_rencana' => ['required', 'date'],
            'waktu_selesai_rencana' => ['required', 'date', 'after:waktu_mulai_rencana'],
        ]);

        $mulai = Carbon::parse($data['waktu_mulai_rencana']);
        $selesai = Carbon::parse($data['waktu_selesai_rencana']);

        $bentrok = RuangOperasi::whereIn('status_operasi', ['Terjadwal', 'Berlangsung', 'Pasca Operasi - RR'])
            ->where(function ($q) use ($data) {
                $q->where('id_ruang_operasi', $data['id_ruang_operasi'])
                    ->orWhere('dokter_bedah_id', $data['dokter_bedah_id']);
            })
            ->get()
            ->first(fn (RuangOperasi $op) => Jadwal::beririsan(
                $mulai,
                $selesai,
                $op->waktu_mulai_rencana,
                $op->waktu_selesai_rencana
            ));

        if ($bentrok) {
            return response()->json([
                'message' => "Bentrok jadwal ruang operasi atau dokter bedah dengan tindakan '{$bentrok->nama_tindakan}'.",
            ], 409);
        }

        $actor = $request->attributes->get('actor_user');
        $dept = Department::first();

        $encounter = Encounter::create([
            'patient_id' => $data['patient_id'],
            'department_id' => $dept->id,
            'provider_id' => $data['dokter_bedah_id'],
            'location_id' => $data['id_ruang_operasi'],
            'reason' => $data['nama_tindakan'],
            'jenis_encounter' => 'Operasi',
            'status' => 'open',
        ]);

        $operasi = RuangOperasi::create([
            ...$data,
            'encounter_id' => $encounter->id,
            'status_operasi' => 'Terjadwal',
            'surgical_safety_verified' => false,
        ]);

        Audit::catat('ruang_operasi', 'jadwal_baru', $operasi->id, $actor, null, $operasi->toArray());

        return response()->json([
            'message' => 'Jadwal operasi berhasil dibuat.',
            'data' => $operasi->load(['patient', 'ruangOperasi', 'dokterBedah']),
        ], 201);
    }

    public function checklist(Request $request, int $id): JsonResponse
    {
        $operasi = RuangOperasi::findOrFail($id);
        $actor = $request->attributes->get('actor_user');
        $verified = (bool) $request->input('surgical_safety_verified', ! $operasi->surgical_safety_verified);

        $operasi->update([
            'surgical_safety_verified' => $verified,
            'verified_by' => $verified ? $actor?->id : null,
            'verified_at' => $verified ? now() : null,
        ]);

        Audit::catat('ruang_operasi', 'checklist_safety', $operasi->id, $actor, null, [
            'surgical_safety_verified' => $verified,
        ]);

        return response()->json([
            'message' => $verified ? 'Surgical Safety Checklist terverifikasi.' : 'Verifikasi checklist dibatalkan.',
            'data' => $operasi->fresh(),
        ]);
    }

    public function ubahStatus(Request $request, int $id): JsonResponse
    {
        $operasi = RuangOperasi::findOrFail($id);
        $data = $request->validate([
            'status_operasi' => ['required', 'in:' . implode(',', Enum::STATUS_OPERASI)],
            'laporan_operasi' => ['nullable', 'string'],
            'alasan_batal' => ['nullable', 'string', 'max:255'],
        ]);

        $target = $data['status_operasi'];
        $urutan = [
            'Terjadwal' => 'Berlangsung',
            'Berlangsung' => 'Pasca Operasi - RR',
            'Pasca Operasi - RR' => 'Selesai',
        ];

        if ($target === 'Dibatalkan') {
            if (empty(trim((string) ($data['alasan_batal'] ?? '')))) {
                return response()->json(['message' => 'Alasan pembatalan operasi wajib diisi.'], 422);
            }
        } elseif (($urutan[$operasi->status_operasi] ?? null) !== $target) {
            return response()->json([
                'message' => "Alur status operasi harus bertahap (dari {$operasi->status_operasi} ke {$urutan[$operasi->status_operasi]}).",
            ], 422);
        }

        if ($target === 'Berlangsung' && ! $operasi->surgical_safety_verified) {
            return response()->json([
                'message' => 'Verifikasi Surgical Safety Checklist wajib diselesaikan sebelum operasi berlangsung.',
            ], 422);
        }

        if ($target === 'Selesai' && empty(trim((string) ($data['laporan_operasi'] ?? '')))) {
            return response()->json([
                'message' => 'Laporan operasi wajib diisi sebelum menutup tindakan.',
            ], 422);
        }

        $actor = $request->attributes->get('actor_user');
        $before = $operasi->status_operasi;

        $operasi->update([
            'status_operasi' => $target,
            'laporan_operasi' => $data['laporan_operasi'] ?? $operasi->laporan_operasi,
            'alasan_batal' => $data['alasan_batal'] ?? $operasi->alasan_batal,
        ]);

        if ($target === 'Selesai') {
            PatientIssue::create([
                'patient_id' => $operasi->patient_id,
                'encounter_id' => $operasi->encounter_id,
                'type' => 'surgery',
                'title' => $operasi->nama_tindakan,
                'begdate' => now()->toDateString(),
                'comments' => $data['laporan_operasi'] ?? null,
                'is_active' => true,
            ]);
            if ($operasi->encounter_id) {
                Encounter::where('id', $operasi->encounter_id)->update([
                    'status' => 'closed',
                    'waktu_selesai' => now(),
                ]);
            }
        }

        Audit::catat('ruang_operasi', 'ubah_status', $operasi->id, $actor, ['status_operasi' => $before], ['status_operasi' => $target]);

        return response()->json([
            'message' => "Status operasi diperbarui menjadi {$target}.",
            'data' => $operasi->fresh(),
        ]);
    }
}
