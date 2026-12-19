<?php

use App\Http\Controllers\Api\ClinicAiController;
use App\Http\Controllers\Api\EncounterController;
use App\Http\Controllers\Api\EncounterServiceController;
use App\Http\Controllers\Api\MedicalRecordController;
use App\Http\Controllers\Api\MedicalServiceController;
use App\Http\Controllers\Api\MetaController;
use App\Http\Controllers\Api\PatientController;
use App\Http\Controllers\Api\QueueController;
use Illuminate\Support\Facades\Route;

// Metadata klinik (poli, tenaga medis, tanggal)
Route::get('meta', [MetaController::class, 'index']);

// 1. Registrasi Pasien & Papan Antrean (OpenEMR patient_data & patient_tracker)
Route::apiResource('patients', PatientController::class)->except(['destroy']);
Route::get('queues', [QueueController::class, 'index']);
Route::post('queues', [QueueController::class, 'store']);
Route::post('queues/call-next', [QueueController::class, 'callNext']);
Route::patch('queues/{queue}/status', [QueueController::class, 'updateStatus']);

// 2. Rekam Medis (Referensi OpenEMR)
Route::get('patients/{patient}/chart', [MedicalRecordController::class, 'patientChart']);
Route::post('patients/{patient}/issues', [MedicalRecordController::class, 'storeIssue']);
Route::patch('issues/{issue}', [MedicalRecordController::class, 'updateIssue']);

Route::post('encounters', [EncounterController::class, 'store']);
Route::get('encounters/{encounter}', [EncounterController::class, 'show']);
Route::post('encounters/{encounter}/close', [EncounterController::class, 'close']);
Route::post('encounters/{encounter}/vitals', [MedicalRecordController::class, 'storeVitals']);
Route::post('encounters/{encounter}/soap', [MedicalRecordController::class, 'storeSoap']);
Route::post('encounters/{encounter}/prescriptions', [MedicalRecordController::class, 'storePrescription']);

// 3. Layanan Medis & Lembar Biaya Kunjungan
Route::apiResource('medical-services', MedicalServiceController::class)->except(['show', 'destroy']);
Route::get('encounters/{encounter}/services', [EncounterServiceController::class, 'index']);
Route::post('encounters/{encounter}/services', [EncounterServiceController::class, 'store']);
Route::post('encounters/{encounter}/services/mark-paid', [EncounterServiceController::class, 'markPaid']);
Route::delete('encounter-services/{encounterService}', [EncounterServiceController::class, 'destroy']);

// 4. Dukungan Keputusan Klinis Gemini
Route::post('ai/clinical-review', [ClinicAiController::class, 'clinicalReview']);
Route::post('ai/chart-summary', [ClinicAiController::class, 'chartSummary']);
Route::post('ai/suggest-icd10', [ClinicAiController::class, 'suggestIcd10']);
Route::post('ai/suggest-triage', [ClinicAiController::class, 'suggestTriage']);
