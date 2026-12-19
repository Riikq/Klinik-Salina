<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Encounter;
use App\Models\EncounterService;
use App\Models\MedicalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EncounterServiceController extends Controller
{
    public function index(Encounter $encounter): JsonResponse
    {
        $items = $encounter->encounterServices()
            ->with(['service', 'provider:id,name'])
            ->get();

        $subtotal = $items->sum(fn (EncounterService $i) => $i->unit_price * $i->quantity);
        $discounts = $items->sum(fn (EncounterService $i) => min($i->unit_price * $i->quantity, $i->discount));
        $grandTotal = $items->sum('total_price');

        return response()->json([
            'data' => $items,
            'summary' => [
                'subtotal' => $subtotal,
                'discounts' => $discounts,
                'grand_total' => $grandTotal,
                'unpaid_count' => $items->where('billing_status', '!=', 'paid')->count(),
                'paid_count' => $items->where('billing_status', 'paid')->count(),
            ],
        ]);
    }

    public function store(Request $request, Encounter $encounter): JsonResponse
    {
        $data = $request->validate([
            'medical_service_id' => ['required', 'exists:medical_services,id'],
            'provider_id' => ['nullable', 'exists:users,id'],
            'quantity' => ['nullable', 'integer', 'min:1'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'clinical_notes' => ['nullable', 'string'],
        ], [
            'medical_service_id.*' => 'Silakan pilih layanan medis yang valid.',
        ]);

        $service = MedicalService::findOrFail($data['medical_service_id']);
        $quantity = max(1, (int) ($data['quantity'] ?? 1));
        $discount = max(0, (float) ($data['discount'] ?? 0));

        $item = EncounterService::create([
            'encounter_id' => $encounter->id,
            'medical_service_id' => $service->id,
            'provider_id' => $data['provider_id'] ?? $encounter->provider_id,
            'quantity' => $quantity,
            'unit_price' => $service->price,
            'discount' => $discount,
            'total_price' => max(0, ($service->price * $quantity) - $discount),
            'clinical_notes' => $data['clinical_notes'] ?? null,
            'billing_status' => 'unbilled',
        ]);

        $item->load('service');

        return response()->json([
            'message' => 'Layanan medis ditambahkan ke lembar biaya.',
            'data' => $item,
        ], 201);
    }

    public function markPaid(Encounter $encounter): JsonResponse
    {
        $updated = $encounter->encounterServices()
            ->where('billing_status', '!=', 'paid')
            ->update(['billing_status' => 'paid']);

        return response()->json([
            'message' => $updated > 0
                ? "{$updated} item layanan ditandai lunas."
                : 'Semua item sudah lunas.',
        ]);
    }

    public function destroy(EncounterService $encounterService): JsonResponse
    {
        if ($encounterService->billing_status === 'paid') {
            return response()->json([
                'message' => 'Item layanan yang sudah lunas tidak dapat dihapus.',
            ], 422);
        }

        $encounterService->delete();

        return response()->json([
            'message' => 'Layanan dihapus dari kunjungan.',
        ]);
    }
}
