export interface SchemaMappingRow {
  module: string;
  laravelModel: string;
  mysqlTable: string;
  openEmrEquivalent: string;
  keyColumns: string;
}

export const OPENEMR_SCHEMA_MAPPINGS: SchemaMappingRow[] = [
  {
    module: '1. Registrasi Pasien',
    laravelModel: 'Patient',
    mysqlTable: 'patients',
    openEmrEquivalent: 'patient_data',
    keyColumns: 'mrn (pubpid), national_id, first_name, last_name, dob, gender, blood_type, insurance_*',
  },
  {
    module: '1. Antrean Pasien',
    laravelModel: 'Queue',
    mysqlTable: 'queues',
    openEmrEquivalent: 'patient_tracker',
    keyColumns: 'patient_id, department_id, queue_date, queue_number, queue_code, priority, status',
  },
  {
    module: '2. Rekam Medis',
    laravelModel: 'Encounter',
    mysqlTable: 'encounters',
    openEmrEquivalent: 'form_encounter',
    keyColumns: 'encounter_number, patient_id, queue_id, provider_id, encounter_date, onset_date, reason',
  },
  {
    module: '2. Rekam Medis',
    laravelModel: 'VitalSign',
    mysqlTable: 'vital_signs',
    openEmrEquivalent: 'form_vitals',
    keyColumns: 'bps, bpd, pulse, respiration, temperature, oxygen_saturation, weight_kg, height_cm, bmi',
  },
  {
    module: '2. Rekam Medis',
    laravelModel: 'SoapNote',
    mysqlTable: 'soap_notes',
    openEmrEquivalent: 'form_soap',
    keyColumns: 'encounter_id, provider_id, subjective, objective, assessment, plan, icd10_code',
  },
  {
    module: '2. Rekam Medis',
    laravelModel: 'PatientIssue',
    mysqlTable: 'patient_issues',
    openEmrEquivalent: 'lists + issue_encounter',
    keyColumns: 'type (problem/allergy/medication/surgery), title, diagnosis_code, severity, reaction, is_active',
  },
  {
    module: '2. Rekam Medis',
    laravelModel: 'Prescription',
    mysqlTable: 'prescriptions',
    openEmrEquivalent: 'prescriptions',
    keyColumns: 'drug_name, dosage, form, route, frequency, quantity, refills, instructions, start_date',
  },
  {
    module: '3. Layanan Medis',
    laravelModel: 'MedicalService',
    mysqlTable: 'medical_services',
    openEmrEquivalent: 'codes / Katalog Tarif',
    keyColumns: 'code, name, category, description, price, is_active',
  },
  {
    module: '3. Layanan Medis',
    laravelModel: 'EncounterService',
    mysqlTable: 'encounter_services',
    openEmrEquivalent: 'Lembar Biaya / billing',
    keyColumns: 'encounter_id, medical_service_id, quantity, unit_price, discount, total_price, billing_status',
  },
];

export interface ApiEndpointSpec {
  id: string;
  group: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  controllerAction: string;
  description: string;
  sampleBody?: Record<string, unknown>;
}

export const LARAVEL_API_ENDPOINTS: ApiEndpointSpec[] = [
  {
    id: 'patients-list',
    group: 'Registrasi Pasien & Antrean',
    method: 'GET',
    path: '/api/patients',
    controllerAction: 'PatientController@index',
    description: 'Daftar pasien terpaginasi dengan pencarian langsung berdasarkan No. RM, nama, telepon, atau NIK.',
  },
  {
    id: 'patients-create',
    group: 'Registrasi Pasien & Antrean',
    method: 'POST',
    path: '/api/patients',
    controllerAction: 'PatientController@store',
    description: 'Mendaftarkan pasien baru dan membuat Nomor Rekam Medis (MRN) bergaya OpenEMR secara otomatis.',
    sampleBody: {
      first_name: 'Nadia',
      last_name: 'Kusuma',
      dob: '1994-03-11',
      gender: 'female',
      blood_type: 'A+',
      phone: '0812-3344-5566',
      insurance_provider: 'BPJS Kesehatan',
    },
  },
  {
    id: 'queues-list',
    group: 'Registrasi Pasien & Antrean',
    method: 'GET',
    path: '/api/queues',
    controllerAction: 'QueueController@index',
    description: 'Papan antrean harian yang diurutkan berdasarkan prioritas (gawat darurat terlebih dahulu) dan nomor antrean.',
  },
  {
    id: 'queues-call-next',
    group: 'Registrasi Pasien & Antrean',
    method: 'POST',
    path: '/api/queues/call-next',
    controllerAction: 'QueueController@callNext',
    description: 'Memanggil pasien berikutnya secara atomik per poli dengan penguncian baris lockForUpdate.',
    sampleBody: { department_id: 1 },
  },
  {
    id: 'patient-chart',
    group: 'Rekam Medis (OpenEMR)',
    method: 'GET',
    path: '/api/patients/1/chart',
    controllerAction: 'MedicalRecordController@patientChart',
    description: 'Ringkasan rekam medis longitudinal ala OpenEMR berisi riwayat masalah, tanda vital, resep, dan kunjungan.',
  },
  {
    id: 'encounter-show',
    group: 'Rekam Medis (OpenEMR)',
    method: 'GET',
    path: '/api/encounters/1',
    controllerAction: 'EncounterController@show',
    description: 'Memuat catatan kunjungan lengkap meliputi tanda vital, catatan SOAP, masalah pasien, resep, dan lembar biaya.',
  },
  {
    id: 'services-list',
    group: 'Layanan Medis & Lembar Biaya',
    method: 'GET',
    path: '/api/medical-services',
    controllerAction: 'MedicalServiceController@index',
    description: 'Katalog tarif layanan medis aktif yang dikelompokkan berdasarkan kategori.',
  },
  {
    id: 'encounter-services',
    group: 'Layanan Medis & Lembar Biaya',
    method: 'GET',
    path: '/api/encounters/1/services',
    controllerAction: 'EncounterServiceController@index',
    description: 'Rincian lembar biaya kunjungan dengan perhitungan subtotal, diskon, dan total akhir dari server.',
  },
];

export const LARAVEL_ROUTES_SNIPPET = `<?php

use App\\Http\\Controllers\\Api\\EncounterController;
use App\\Http\\Controllers\\Api\\EncounterServiceController;
use App\\Http\\Controllers\\Api\\MedicalRecordController;
use App\\Http\\Controllers\\Api\\MedicalServiceController;
use App\\Http\\Controllers\\Api\\PatientController;
use App\\Http\\Controllers\\Api\\QueueController;
use Illuminate\\Support\\Facades\\Route;

// 1. Registrasi Pasien & Antrean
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

// 3. Layanan Medis & Penagihan Kunjungan
Route::apiResource('medical-services', MedicalServiceController::class)->except(['show', 'destroy']);
Route::get('encounters/{encounter}/services', [EncounterServiceController::class, 'index']);
Route::post('encounters/{encounter}/services', [EncounterServiceController::class, 'store']);
Route::post('encounters/{encounter}/services/mark-paid', [EncounterServiceController::class, 'markPaid']);
Route::delete('encounter-services/{encounterService}', [EncounterServiceController::class, 'destroy']);`;
