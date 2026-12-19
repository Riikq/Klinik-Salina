<?php

namespace App\Http\Controllers\LayananMedis;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Encounter;
use App\Models\IgdTriase;
use App\Models\Location;
use App\Models\VitalSign;
use App\Support\Audit;
use App\Support\Enum;
use App\Support\Triase;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class IgdTriageController extends Controller
{
    public function index(): JsonResponse
    {
        $rows = IgdTriase::with(['patient:id,mrn,first_name,last_name,dob,gender', 'petugas:id,name,jabatan'])
            ->orderByRaw("FIELD(kategori, 'merah', 'kuning', 'hijau', 'hitam')")
            ->orderByDesc('waktu_triase')
            ->get();

        return response()->json(['data' => $rows]);
    }

    public function saranTriase(Request $request): JsonResponse
    {
        $saran = Triase::hitungSaran($request->only([
            'tekanan_darah',
            'frekuensi_nadi',
            'frekuensi_napas',
            'suhu_tubuh',
            'spo2',
            'skor_gcs',
        ]));

        return response()->json(['data' => $saran]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'exists:patients,id'],
            'kategori' => ['required', 'in:' . implode(',', Enum::KATEGORI_TRIASE)],
            'penentu_klinis' => ['required', 'string', 'max:255'],
            'alasan_override' => ['nullable', 'string'],
            'keluhan_utama' => ['required', 'string'],
            'tekanan_darah' => ['nullable', 'string', 'max:20'],
            'frekuensi_nadi' => ['nullable', 'integer', 'min:0', 'max:260'],
            'frekuensi_napas' => ['nullable', 'integer', 'min:0', 'max:80'],
            'suhu_tubuh' => ['nullable', 'numeric', 'min:30', 'max:45'],
            'spo2' => ['nullable', 'integer', 'min:0', 'max:100'],
            'skor_gcs' => ['nullable', 'integer', 'min:3', 'max:15'],
            'disposisi' => ['nullable', 'in:' . implode(',', Enum::DISPOSISI_IGD)],
        ]);

        $saran = Triase::hitungSaran($data);
        $isOverride = $data['kategori'] !== $saran['kategori'];

        if ($isOverride && empty(trim((string) ($data['alasan_override'] ?? '')))) {
            return response()->json([
                'message' => "Kategori dipilih ({$data['kategori']}) berbeda dengan saran BVA-1 ({$saran['kategori']}). Alasan override wajib diisi.",
            ], 422);
        }

        $actor = $request->attributes->get('actor_user');

        $record = DB::transaction(function () use ($data, $saran, $isOverride, $actor) {
            $igdLoc = Location::where('jenis_lokasi', 'IGD')->first();
            $dept = Department::first();

            $encounter = Encounter::create([
                'patient_id' => $data['patient_id'],
                'department_id' => $dept->id,
                'provider_id' => $actor?->id ?? 1,
                'location_id' => $igdLoc?->id,
                'reason' => $data['keluhan_utama'],
                'jenis_encounter' => 'IGD',
                'status' => 'open',
            ]);

            if (! empty($data['tekanan_darah']) && preg_match('/^(\d+)\s*\/\s*(\d+)$/', $data['tekanan_darah'], $m)) {
                VitalSign::create([
                    'encounter_id' => $encounter->id,
                    'patient_id' => $data['patient_id'],
                    'recorded_by' => $actor?->id ?? 1,
                    'recorded_at' => now(),
                    'bps' => (int) $m[1],
                    'bpd' => (int) $m[2],
                    'pulse' => $data['frekuensi_nadi'] ?? null,
                    'respiration' => $data['frekuensi_napas'] ?? null,
                    'temperature' => $data['suhu_tubuh'] ?? null,
                    'oxygen_saturation' => $data['spo2'] ?? null,
                    'gcs' => $data['skor_gcs'] ?? null,
                ]);
            }

            $triase = IgdTriase::create([
                'encounter_id' => $encounter->id,
                'patient_id' => $data['patient_id'],
                'location_id' => $igdLoc?->id,
                'kategori' => $data['kategori'],
                'kategori_saran' => $saran['kategori'],
                'override' => $isOverride,
                'alasan_override' => $isOverride ? $data['alasan_override'] : null,
                'penentu_klinis' => $data['penentu_klinis'],
                'keluhan_utama' => $data['keluhan_utama'],
                'tekanan_darah' => $data['tekanan_darah'] ?? null,
                'frekuensi_nadi' => $data['frekuensi_nadi'] ?? null,
                'frekuensi_napas' => $data['frekuensi_napas'] ?? null,
                'suhu_tubuh' => $data['suhu_tubuh'] ?? null,
                'spo2' => $data['spo2'] ?? null,
                'skor_gcs' => $data['skor_gcs'] ?? null,
                'disposisi' => $data['disposisi'] ?? 'Observasi IGD',
                'petugas_id' => $actor?->id ?? 1,
                'waktu_triase' => now(),
            ]);

            Audit::catat('igd', 'catat_triase', $triase->id, $actor, null, $triase->toArray());

            return $triase->load(['patient:id,mrn,first_name,last_name,dob,gender', 'petugas:id,name,jabatan']);
        });

        return response()->json([
            'message' => 'Triase IGD berhasil dicatat dan disinkronkan ke Rekam Medis.',
            'data' => $record,
        ], 201);
    }

    public function disposisi(Request $request, int $id): JsonResponse
    {
        $triase = IgdTriase::findOrFail($id);
        $data = $request->validate([
            'disposisi' => ['required', 'in:' . implode(',', Enum::DISPOSISI_IGD)],
        ]);

        $actor = $request->attributes->get('actor_user');
        $before = $triase->toArray();
        $triase->update(['disposisi' => $data['disposisi']]);

        if ($triase->encounter_id && in_array($data['disposisi'], ['Pulang', 'Rujuk'], true)) {
            Encounter::where('id', $triase->encounter_id)->update([
                'status' => 'closed',
                'waktu_selesai' => now(),
            ]);
        }

        Audit::catat('igd', 'ubah_disposisi', $triase->id, $actor, $before, $triase->fresh()->toArray());

        return response()->json([
            'message' => "Disposisi IGD diperbarui menjadi {$data['disposisi']}.",
            'data' => $triase->fresh(),
        ]);
    }
}
