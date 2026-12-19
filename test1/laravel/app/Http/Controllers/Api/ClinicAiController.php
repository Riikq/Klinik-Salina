<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Encounter;
use App\Models\Patient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class ClinicAiController extends Controller
{
    private function callGemini(string $model, string $systemInstruction, string $prompt, ?array $schema = null): array
    {
        $apiKey = config('services.gemini.key', env('GEMINI_API_KEY'));
        if (empty($apiKey)) {
            abort(500, 'GEMINI_API_KEY belum dikonfigurasi pada server.');
        }

        $payload = [
            'model' => $model,
            'input' => $prompt,
            'system_instruction' => $systemInstruction,
            'store' => false,
        ];

        if ($schema !== null) {
            $payload['response_format'] = $schema;
        }

        $response = Http::withHeaders([
            'x-goog-api-key' => $apiKey,
            'Content-Type' => 'application/json',
        ])->post('https://generativelanguage.googleapis.com/v1beta/interactions', $payload);

        if ($response->failed()) {
            abort($response->status(), $response->json('error.message') ?? 'Permintaan asisten klinis gagal.');
        }

        $outputs = $response->json('outputs', []);
        $text = collect($outputs)->reverse()->firstWhere('type', 'text')['text'] ?? '';

        return [
            'text' => $text,
            'model' => $model,
        ];
    }

    public function clinicalReview(Request $request): JsonResponse
    {
        $encounter = Encounter::with([
            'patient.issues' => fn ($q) => $q->where('is_active', true),
            'vitalSigns',
            'soapNotes',
            'prescriptions',
            'encounterServices.service',
        ])->find($request->input('encounter_id'));

        if (! $encounter) {
            return response()->json(['message' => 'Kunjungan tidak ditemukan.'], 404);
        }

        $question = trim((string) $request->input('question', ''));
        $prompt = json_encode($encounter->toArray(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        if ($question !== '') {
            $prompt .= "\n\nPertanyaan klinisi: {$question}";
        }

        $result = $this->callGemini(
            'gemini-helium',
            'Anda adalah peninjau dukungan keputusan klinis untuk klinik rawat jalan berbasis OpenEMR di Indonesia. Jawab seluruhnya dalam Bahasa Indonesia yang jelas dan terstruktur, mencakup: (1) Pemeriksaan keamanan alergi & interaksi obat, (2) Diagnosis banding yang perlu dipertimbangkan, (3) Saran pemeriksaan penunjang atau tindak lanjut yang terlewat, (4) Kelengkapan dokumentasi / kode ICD-10.',
            $prompt
        );

        return response()->json($result);
    }

    public function chartSummary(Request $request): JsonResponse
    {
        $patient = Patient::with(['issues', 'vitalSigns', 'prescriptions', 'encounters'])
            ->find($request->input('patient_id'));

        if (! $patient) {
            return response()->json(['message' => 'Pasien tidak ditemukan.'], 404);
        }

        $result = $this->callGemini(
            'gemini-helium',
            'Anda adalah pembuat ringkasan rekam medis klinis untuk serah terima pasien rawat jalan di OpenEMR. Tulis seluruhnya dalam Bahasa Indonesia dengan struktur ringkas: Peringatan Kritis, Kondisi Kronis & Obat Aktif, Tren Tanda Vital Terbaru, dan Fokus Klinis Berikutnya.',
            json_encode($patient->toArray(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)
        );

        return response()->json($result);
    }

    public function suggestIcd10(Request $request): JsonResponse
    {
        $clinicalText = trim((string) $request->input('clinical_text', ''));
        if ($clinicalText === '') {
            return response()->json(['message' => 'Isi catatan klinis atau asesmen terlebih dahulu.'], 422);
        }

        $result = $this->callGemini(
            'gemini-3.5-flash-lite',
            'Anda adalah ahli kode rekam medis klinis. Kembalikan JSON berisi daftar kode ICD-10 yang paling sesuai beserta deskripsi singkat dalam Bahasa Indonesia.',
            "Catatan klinis: {$clinicalText}"
        );

        return response()->json($result);
    }

    public function suggestTriage(Request $request): JsonResponse
    {
        $visitReason = trim((string) $request->input('visit_reason', ''));
        if ($visitReason === '') {
            return response()->json(['message' => 'Masukkan keluhan kunjungan terlebih dahulu.'], 422);
        }

        $result = $this->callGemini(
            'gemini-3.5-flash-lite',
            'Anda adalah asisten perawat triase di klinik rawat jalan Indonesia. Klasifikasikan prioritas sebagai "urgent" atau "normal", rekomendasikan poli (GEN = Poli Umum, DEN = Poli Gigi, PED = Poli Anak), dan tulis alasan singkat dalam Bahasa Indonesia.',
            "Keluhan kunjungan: {$visitReason}"
        );

        return response()->json($result);
    }
}
