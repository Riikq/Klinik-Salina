<?php

namespace App\Http\Controllers\Salina;

use App\Http\Controllers\Controller;
use App\Models\Pendaftaran;
use App\Models\Queue;
use App\Models\RiwayatAntrian;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AntrianController extends Controller
{
    public function panggil(Request $request, int $id): JsonResponse
    {
        $queue = Queue::findOrFail($id);
        $pendaftaran = Pendaftaran::where('queue_id', $queue->id)->first();
        if ($pendaftaran && $pendaftaran->status_pendaftaran === 'menunggu') {
            return response()->json([
                'message' => 'Pasien belum melakukan validasi check-in di resepsionis.',
            ], 422);
        }

        $sebelum = $queue->status;
        $queue->update([
            'status' => 'called',
            'called_at' => $queue->called_at ?? now(),
        ]);

        if ($pendaftaran) {
            $pendaftaran->update(['status_pendaftaran' => 'dipanggil']);
        }

        $actor = $request->attributes->get('actor_user');
        RiwayatAntrian::create([
            'queue_id' => $queue->id,
            'aksi' => $sebelum === 'called' ? 'panggil_ulang' : 'panggil',
            'status_sebelum' => $sebelum,
            'status_sesudah' => 'called',
            'actor_id' => $actor?->id,
            'catatan' => $sebelum === 'called' ? 'Panggil ulang di papan antrean' : 'Pasien dipanggil',
            'created_at' => now(),
        ]);

        return response()->json([
            'message' => "Nomor antrean {$queue->queue_code} dipanggil.",
            'data' => $queue->fresh(['patient', 'department', 'doctor']),
        ]);
    }

    public function lewati(Request $request, int $id): JsonResponse
    {
        $queue = Queue::findOrFail($id);
        $sebelum = $queue->status;
        $queue->update(['status' => 'waiting']);

        $actor = $request->attributes->get('actor_user');
        RiwayatAntrian::create([
            'queue_id' => $queue->id,
            'aksi' => 'lewati',
            'status_sebelum' => $sebelum,
            'status_sesudah' => 'waiting',
            'actor_id' => $actor?->id,
            'catatan' => 'Pasien dilewati sementara (tidak merespons panggilan)',
            'created_at' => now(),
        ]);

        return response()->json([
            'message' => "Nomor antrean {$queue->queue_code} dilewati sementara.",
            'data' => $queue->fresh(),
        ]);
    }

    public function batal(Request $request, int $id): JsonResponse
    {
        $queue = Queue::findOrFail($id);
        $sebelum = $queue->status;
        $queue->update(['status' => 'cancelled']);

        $pendaftaran = Pendaftaran::where('queue_id', $queue->id)->first();
        if ($pendaftaran) {
            $pendaftaran->update(['status_pendaftaran' => 'dibatalkan']);
            if ($pendaftaran->slot_id) {
                $pendaftaran->slot()->update(['status' => 'free']);
            }
        }

        $actor = $request->attributes->get('actor_user');
        RiwayatAntrian::create([
            'queue_id' => $queue->id,
            'aksi' => 'batal',
            'status_sebelum' => $sebelum,
            'status_sesudah' => 'cancelled',
            'actor_id' => $actor?->id,
            'catatan' => $request->input('alasan', 'Dibatalkan oleh petugas/pasien'),
            'created_at' => now(),
        ]);

        return response()->json([
            'message' => "Antrean {$queue->queue_code} dibatalkan dan kuota slot dikembalikan.",
            'data' => $queue->fresh(),
        ]);
    }
}
