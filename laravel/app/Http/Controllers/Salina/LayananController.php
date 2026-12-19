<?php

namespace App\Http\Controllers\Salina;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Schedule;
use App\Models\Slot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LayananController extends Controller
{
    public function index(): JsonResponse
    {
        $today = now()->toDateString();
        $layanan = Department::where('is_active', true)->get()->map(function (Department $dept) use ($today) {
            $schedulesToday = Schedule::with('doctor:id,name,specialization')
                ->where('department_id', $dept->id)
                ->whereDate('schedule_date', $today)
                ->where('is_active', true)
                ->orderBy('start_time')
                ->get();

            return [
                'id' => $dept->id,
                'code' => $dept->code,
                'name' => $dept->name,
                'is_active' => $dept->is_active,
                'schedules_today' => $schedulesToday,
            ];
        });

        return response()->json(['data' => $layanan]);
    }

    public function tanggal(int $id): JsonResponse
    {
        $dates = Schedule::where('department_id', $id)
            ->where('is_active', true)
            ->whereDate('schedule_date', '>=', now()->toDateString())
            ->orderBy('schedule_date')
            ->pluck('schedule_date')
            ->map(fn ($d) => (string) $d)
            ->unique()
            ->values();

        return response()->json(['data' => $dates]);
    }

    public function dokter(Request $request, int $id): JsonResponse
    {
        $tanggal = $request->query('tanggal', now()->toDateString());

        $schedules = Schedule::with(['doctor:id,name,specialization', 'location:id,nama_lokasi'])
            ->withCount(['slots as free_slots_count' => fn ($q) => $q->where('status', 'free')])
            ->where('department_id', $id)
            ->whereDate('schedule_date', $tanggal)
            ->where('is_active', true)
            ->orderBy('start_time')
            ->get();

        return response()->json(['data' => $schedules]);
    }

    public function slot(int $id): JsonResponse
    {
        $slots = Slot::where('schedule_id', $id)
            ->orderBy('start_time')
            ->get();

        return response()->json(['data' => $slots]);
    }
}
