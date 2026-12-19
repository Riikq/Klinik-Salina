<?php

use App\Http\Controllers\Api\ClinicAiController;
use App\Http\Controllers\Api\EncounterController;
use App\Http\Controllers\Api\EncounterServiceController;
use App\Http\Controllers\Api\MedicalRecordController;
use App\Http\Controllers\Api\MedicalServiceController;
use App\Http\Controllers\Api\MetaController;
use App\Http\Controllers\Api\PatientController;
use App\Http\Controllers\Api\QueueController;
use App\Http\Controllers\LayananMedis\HakAksesController;
use App\Http\Controllers\LayananMedis\IgdTriageController;
use App\Http\Controllers\LayananMedis\KamarBedController;
use App\Http\Controllers\LayananMedis\RawatInapController;
use App\Http\Controllers\LayananMedis\RawatJalanController;
use App\Http\Controllers\LayananMedis\RuangOperasiController;
use App\Http\Controllers\Salina\AntrianController;
use App\Http\Controllers\Salina\LayananController;
use App\Http\Controllers\Salina\PendaftaranController;
use App\Http\Controllers\Salina\PortalController;
use Illuminate\Support\Facades\Route;

// Metadata Klinik Salina (poli, lokasi, obat, tenaga medis)
Route::get('meta', [MetaController::class, 'index']);

// ============================================================================
// TREE 2 — ANTREAN, PENDAFTARAN ONLINE & PORTAL PASIEN (Salina)
// ============================================================================
Route::get('layanan', [LayananController::class, 'index']);
Route::get('layanan/{id}/tanggal', [LayananController::class, 'tanggal']);
Route::get('layanan/{id}/dokter', [LayananController::class, 'dokter']);
Route::get('jadwal/{id}/slot', [LayananController::class, 'slot']);

Route::post('pendaftaran/verifikasi-pasien', [PendaftaranController::class, 'verifikasiPasien']);
Route::post('pendaftaran', [PendaftaranController::class, 'store']);
Route::post('portal/login', [PortalController::class, 'login']);
Route::post('portal/perubahan-data', [PortalController::class, 'ajukanPerubahanData']);

Route::middleware(['cek.akses:pendaftaran.validasi'])->group(function () {
    Route::get('pendaftaran/cari', [PendaftaranController::class, 'cari']);
    Route::post('pendaftaran/{id}/validasi', [PendaftaranController::class, 'validasi']);
});

Route::middleware(['cek.akses:antrian.kelola'])->group(function () {
    Route::post('antrian/{id}/panggil', [AntrianController::class, 'panggil']);
    Route::post('antrian/{id}/lewati', [AntrianController::class, 'lewati']);
    Route::post('antrian/{id}/batal', [AntrianController::class, 'batal']);
});

// ============================================================================
// TREE 3 — PELAYANAN MEDIS, BED, OPERASI & HAK AKSES
// ============================================================================
Route::middleware(['cek.akses:igd'])->group(function () {
    Route::post('igd/saran-triase', [IgdTriageController::class, 'saranTriase']);
    Route::apiResource('igd', IgdTriageController::class)->only(['index', 'store']);
    Route::patch('igd/{id}/disposisi', [IgdTriageController::class, 'disposisi']);
});

Route::middleware(['cek.akses:rawat_jalan'])->group(function () {
    Route::post('rawat-jalan/{id}/selesai', [RawatJalanController::class, 'selesai']);
});

Route::middleware(['cek.akses:rawat_inap'])->group(function () {
    Route::get('kamar-bed', [KamarBedController::class, 'index']);
    Route::patch('kamar-bed/{id}/status', [KamarBedController::class, 'ubahStatus']);
    Route::get('rawat-inap', [RawatInapController::class, 'index']);
    Route::post('rawat-inap/admisi', [RawatInapController::class, 'admisi']);
    Route::patch('rawat-inap/{id}/rencana-pulang', [RawatInapController::class, 'rencanaPulang']);
    Route::patch('rawat-inap/{id}/pulang', [RawatInapController::class, 'pulang']);
    Route::patch('rawat-inap/{id}/mutasi', [RawatInapController::class, 'mutasi']);
    Route::post('rawat-inap/{id}/cppt', [RawatInapController::class, 'tambahCppt']);
});

Route::middleware(['cek.akses:ruang_operasi'])->group(function () {
    Route::apiResource('ruang-operasi', RuangOperasiController::class)->only(['index', 'store']);
    Route::patch('ruang-operasi/{id}/checklist', [RuangOperasiController::class, 'checklist']);
    Route::patch('ruang-operasi/{id}/status', [RuangOperasiController::class, 'ubahStatus']);
});

Route::middleware(['cek.akses:validasi_operasi'])->group(function () {
    Route::get('hak-akses', [HakAksesController::class, 'index']);
    Route::put('hak-akses/{id}', [HakAksesController::class, 'update']);
    Route::get('audit-log', [HakAksesController::class, 'auditLog']);
});

// ============================================================================
// TREE 1 — REKAM MEDIS OPENEMR & LAYANAN MEDIS
// ============================================================================
Route::apiResource('patients', PatientController::class)->except(['destroy']);
Route::get('queues', [QueueController::class, 'index']);
Route::post('queues', [QueueController::class, 'store']);
Route::post('queues/call-next', [QueueController::class, 'callNext']);
Route::patch('queues/{queue}/status', [QueueController::class, 'updateStatus']);

Route::get('patients/{patient}/chart', [MedicalRecordController::class, 'patientChart']);
Route::post('patients/{patient}/issues', [MedicalRecordController::class, 'storeIssue']);
Route::patch('issues/{issue}', [MedicalRecordController::class, 'updateIssue']);

Route::post('encounters', [EncounterController::class, 'store']);
Route::get('encounters/{encounter}', [EncounterController::class, 'show']);
Route::post('encounters/{encounter}/close', [EncounterController::class, 'close']);
Route::post('encounters/{encounter}/vitals', [MedicalRecordController::class, 'storeVitals']);
Route::post('encounters/{encounter}/soap', [MedicalRecordController::class, 'storeSoap']);
Route::post('encounters/{encounter}/prescriptions', [MedicalRecordController::class, 'storePrescription']);

Route::apiResource('medical-services', MedicalServiceController::class)->except(['show', 'destroy']);
Route::get('encounters/{encounter}/services', [EncounterServiceController::class, 'index']);
Route::post('encounters/{encounter}/services', [EncounterServiceController::class, 'store']);
Route::post('encounters/{encounter}/services/mark-paid', [EncounterServiceController::class, 'markPaid']);
Route::delete('encounter-services/{encounterService}', [EncounterServiceController::class, 'destroy']);

// Dukungan Keputusan Klinis Gemini
Route::post('ai/clinical-review', [ClinicAiController::class, 'clinicalReview']);
Route::post('ai/chart-summary', [ClinicAiController::class, 'chartSummary']);
Route::post('ai/suggest-icd10', [ClinicAiController::class, 'suggestIcd10']);
Route::post('ai/suggest-triage', [ClinicAiController::class, 'suggestTriage']);
