<?php

namespace App\Http\Controllers\LayananMedis;

use App\Http\Controllers\Controller;
use App\Models\BedStatus;
use App\Models\CpptEntri;
use App\Models\Department;
use App\Models\Encounter;
use App\Models\Location;
use App\Models\RawatInap;
use App\Models\SoapNote;
use App\Support\Audit;
use App\Support\Bed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RawatInapController extends Controller
{
    public function index(): JsonResponse
    {
        $rows = RawatInap::with([
            'patient:id,mrn,first_name,last_name,dob,gender',
            'bed:id,nama_lokasi,alamat',
            'dpjp:id,name,specialization',
            'cpptEntris.penulis:id,name,jabatan',
        ])->orderByDesc('tanggal_masuk')->get();

        return response()->json(['data' => $rows]);
    }

    public function admisi(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'exists:patients,id'],
            'id_bed' => ['required', 'exists:locations,id'],
            'dpjp_id' => ['required', 'exists:users,id'],
            'diagnosis_masuk' => ['required', 'string', 'max:255'],
        ]);

        $actor = $request->attributes->get('actor_user');

        $inap = DB::transaction(function () use ($data, $actor) {
            $bedStatus = BedStatus::where('id_location', $data['id_bed'])->lockForUpdate()->first();
            $statusSekarang = $bedStatus?->status_bed ?? Bed::STATUS_KOSONG;

            if ($statusSekarang !== Bed::STATUS_KOSONG) {
                abort(422, "Bed tidak tersedia untuk admisi (status saat ini: {$statusSekarang}).");
            }

            $dept = Department::first();
            $encounter = Encounter::create([
                'patient_id' => $data['patient_id'],
                'department_id' => $dept->id,
                'provider_id' => $data['dpjp_id'],
                'location_id' => $data['id_bed'],
                'reason' => $data['diagnosis_masuk'],
                'jenis_encounter' => 'Rawat Inap',
                'status' => 'open',
            ]);

            $rawatInap = RawatInap::create([
                'encounter_id' => $encounter->id,
                'patient_id' => $data['patient_id'],
                'id_bed' => $data['id_bed'],
                'dpjp_id' => $data['dpjp_id'],
                'diagnosis_masuk' => $data['diagnosis_masuk'],
                'status_inap' => 'Dirawat',
                'tanggal_masuk' => now(),
            ]);

            BedStatus::updateOrCreate(
                ['id_location' => $data['id_bed']],
                ['status_bed' => Bed::STATUS_TERISI]
            );

            Audit::catat('rawat_inap', 'admisi', $rawatInap->id, $actor, null, $rawatInap->toArray());

            return $rawatInap->load(['patient', 'bed', 'dpjp:id,name,specialization']);
        });

        return response()->json([
            'message' => 'Admisi rawat inap berhasil dan status bed diperbarui menjadi Terisi.',
            'data' => $inap,
        ], 201);
    }

    public function rencanaPulang(Request $request, int $id): JsonResponse
    {
        $inap = RawatInap::findOrFail($id);
        $actor = $request->attributes->get('actor_user');
        $before = $inap->status_inap;

        $inap->update(['status_inap' => 'Rencana Pulang']);
        Audit::catat('rawat_inap', 'rencana_pulang', $inap->id, $actor, ['status_inap' => $before], ['status_inap' => 'Rencana Pulang']);

        return response()->json([
            'message' => 'Status rawat inap diubah menjadi Rencana Pulang.',
            'data' => $inap->fresh(),
        ]);
    }

    public function pulang(Request $request, int $id): JsonResponse
    {
        $inap = RawatInap::findOrFail($id);
        $actor = $request->attributes->get('actor_user');

        DB::transaction(function () use ($inap, $request, $actor) {
            $inap->update([
                'status_inap' => 'Pulang',
                'tanggal_keluar' => now(),
                'catatan_pemulangan' => $request->input('catatan_pemulangan'),
            ]);

            BedStatus::updateOrCreate(
                ['id_location' => $inap->id_bed],
                ['status_bed' => Bed::STATUS_DIBERSIHKAN]
            );

            if ($inap->encounter_id) {
                Encounter::where('id', $inap->encounter_id)->update([
                    'status' => 'closed',
                    'waktu_selesai' => now(),
                ]);
            }

            Audit::catat('rawat_inap', 'pulang', $inap->id, $actor, null, [
                'status_inap' => 'Pulang',
                'bed_berikutnya' => Bed::STATUS_DIBERSIHKAN,
            ]);
        });

        return response()->json([
            'message' => 'Pasien dipulangkan dan bed otomatis ditandai Dibersihkan.',
            'data' => $inap->fresh(),
        ]);
    }

    public function mutasi(Request $request, int $id): JsonResponse
    {
        $inap = RawatInap::findOrFail($id);
        $data = $request->validate([
            'id_bed_baru' => ['required', 'exists:locations,id'],
        ]);

        $actor = $request->attributes->get('actor_user');

        DB::transaction(function () use ($inap, $data, $actor) {
            $bedBaru = BedStatus::where('id_location', $data['id_bed_baru'])->lockForUpdate()->first();
            $statusBaru = $bedBaru?->status_bed ?? Bed::STATUS_KOSONG;
            if ($statusBaru !== Bed::STATUS_KOSONG) {
                abort(422, "Bed tujuan tidak kosong (status: {$statusBaru}).");
            }

            $bedLamaId = $inap->id_bed;
            $inap->update(['id_bed' => $data['id_bed_baru']]);

            BedStatus::updateOrCreate(['id_location' => $bedLamaId], ['status_bed' => Bed::STATUS_DIBERSIHKAN]);
            BedStatus::updateOrCreate(['id_location' => $data['id_bed_baru']], ['status_bed' => Bed::STATUS_TERISI]);

            Audit::catat('rawat_inap', 'mutasi_bed', $inap->id, $actor, ['id_bed' => $bedLamaId], ['id_bed' => $data['id_bed_baru']]);
        });

        return response()->json([
            'message' => 'Mutasi kamar/bed pasien berhasil diproses.',
            'data' => $inap->fresh(['bed']),
        ]);
    }

    public function tambahCppt(Request $request, int $id): JsonResponse
    {
        $inap = RawatInap::findOrFail($id);
        $data = $request->validate([
            'subjektif' => ['required', 'string'],
            'objektif' => ['required', 'string'],
            'asesmen' => ['required', 'string'],
            'plan' => ['required', 'string'],
        ]);

        $actor = $request->attributes->get('actor_user');

        $cppt = DB::transaction(function () use ($inap, $data, $actor) {
            $entri = CpptEntri::create([
                'rawat_inap_id' => $inap->id,
                'penulis_id' => $actor?->id ?? $inap->dpjp_id,
                'profesi' => $actor?->jabatan ?? 'Tenaga Medis',
                'subjektif' => $data['subjektif'],
                'objektif' => $data['objektif'],
                'asesmen' => $data['asesmen'],
                'plan' => $data['plan'],
                'waktu_entri' => now(),
            ]);

            if ($inap->encounter_id) {
                SoapNote::create([
                    'encounter_id' => $inap->encounter_id,
                    'provider_id' => $actor?->id ?? $inap->dpjp_id,
                    'subjective' => $data['subjektif'],
                    'objective' => $data['objektif'],
                    'assessment' => $data['asesmen'],
                    'plan' => $data['plan'],
                ]);
            }

            Audit::catat('rawat_inap', 'tambah_cppt', $entri->id, $actor, null, $entri->toArray());

            return $entri->load('penulis:id,name,jabatan');
        });

        return response()->json([
            'message' => 'Entri CPPT SOAP berhasil ditambahkan dan disinkronkan ke OpenEMR.',
            'data' => $cppt,
        ], 201);
    }
}
