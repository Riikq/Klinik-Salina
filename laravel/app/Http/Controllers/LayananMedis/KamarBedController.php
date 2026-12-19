<?php

namespace App\Http\Controllers\LayananMedis;

use App\Http\Controllers\Controller;
use App\Models\BedStatus;
use App\Models\Location;
use App\Models\RawatInap;
use App\Support\Audit;
use App\Support\Bed;
use App\Support\Enum;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KamarBedController extends Controller
{
    public function index(): JsonResponse
    {
        $beds = Location::with('bedStatus')
            ->where('jenis_lokasi', 'Bed')
            ->where('status', 'active')
            ->get()
            ->map(function (Location $loc) {
                $inapAktif = RawatInap::with('patient:id,mrn,first_name,last_name')
                    ->where('id_bed', $loc->id)
                    ->whereIn('status_inap', ['Dirawat', 'Rencana Pulang'])
                    ->first();

                return [
                    'id_location' => $loc->id,
                    'nama_lokasi' => $loc->nama_lokasi,
                    'alamat' => $loc->alamat,
                    'status_bed' => $inapAktif ? Bed::STATUS_TERISI : ($loc->bedStatus?->status_bed ?? Bed::STATUS_KOSONG),
                    'rawat_inap_aktif' => $inapAktif,
                ];
            });

        return response()->json([
            'data' => $beds,
            'statistik' => Bed::hitungStatistik(),
        ]);
    }

    public function ubahStatus(Request $request, int $id): JsonResponse
    {
        $loc = Location::where('jenis_lokasi', 'Bed')->findOrFail($id);
        $data = $request->validate([
            'status_bed' => ['required', 'in:' . implode(',', Enum::STATUS_BED)],
        ]);

        $sedangTerisi = RawatInap::where('id_bed', $loc->id)
            ->whereIn('status_inap', ['Dirawat', 'Rencana Pulang'])
            ->exists();

        if ($sedangTerisi) {
            return response()->json([
                'message' => 'Bed sedang ditempati pasien aktif. Gunakan proses Pemulangan atau Mutasi Bed.',
            ], 422);
        }

        $bedStatus = BedStatus::firstOrCreate(
            ['id_location' => $loc->id],
            ['status_bed' => Bed::STATUS_KOSONG]
        );

        if (! Bed::transisiManualValid($bedStatus->status_bed, $data['status_bed'])) {
            return response()->json([
                'message' => "Transisi status bed ST-1 dari {$bedStatus->status_bed} ke {$data['status_bed']} tidak diizinkan.",
            ], 422);
        }

        $actor = $request->attributes->get('actor_user');
        $before = $bedStatus->status_bed;
        $bedStatus->update(['status_bed' => $data['status_bed']]);

        Audit::catat('kamar_bed', 'ubah_status_bed', $loc->id, $actor, ['status_bed' => $before], ['status_bed' => $data['status_bed']]);

        return response()->json([
            'message' => "Status {$loc->nama_lokasi} diperbarui menjadi {$data['status_bed']}.",
            'data' => $bedStatus->fresh(),
        ]);
    }
}
