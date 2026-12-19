export interface SchemaMappingRow {
  module: string;
  laravelModel: string;
  mysqlTable: string;
  openEmrEquivalent: string;
  keyColumns: string;
}

export const OPENEMR_SCHEMA_MAPPINGS: SchemaMappingRow[] = [
  {
    module: '1. Registrasi & Antrean (Tree 2)',
    laravelModel: 'Patient / Schedule / Slot',
    mysqlTable: 'patients, schedules, slots',
    openEmrEquivalent: 'patient_data + Jadwal Praktik',
    keyColumns: 'mrn (RM-000001), national_id, dob, schedule_id, slot_id, status (free/busy)',
  },
  {
    module: '1. Pendaftaran & Antrean (Tree 2)',
    laravelModel: 'Pendaftaran / Queue / Task',
    mysqlTable: 'pendaftarans, queues, riwayat_antrians, tasks',
    openEmrEquivalent: 'patient_tracker + Check-In',
    keyColumns: 'kode_pendaftaran (SLN-...), status_pendaftaran, queue_code, skipped, pesan perubahan',
  },
  {
    module: '2. Pelayanan IGD & Triase (Tree 3)',
    laravelModel: 'IgdTriage / TriaseSupport',
    mysqlTable: 'layanan_igd_triase',
    openEmrEquivalent: 'Emergency Encounter + Vital BVA-1',
    keyColumns: 'kategori (merah/kuning/hijau/hitam), kategori_saran, override, alasan_override, penentu_klinis',
  },
  {
    module: '2. Rawat Inap, Bed & CPPT (Tree 3)',
    laravelModel: 'RawatInap / BedStatus / CpptEntri',
    mysqlTable: 'layanan_rawat_inap, lm_bed_status, cppt_entri',
    openEmrEquivalent: 'Inpatient Stay + ST-1 Bed Map',
    keyColumns: 'status_bed (Kosong/Terisi/Dibersihkan/Pemeliharaan), tanggal_masuk/keluar, SOAP CPPT',
  },
  {
    module: '2. Ruang Operasi & Hak Akses (Tree 3)',
    laravelModel: 'RuangOperasi / AuditLogMedis',
    mysqlTable: 'layanan_ruang_operasi, custom_access_permissions, audit_log_medis',
    openEmrEquivalent: 'OR Schedule + RBAC + Audit',
    keyColumns: 'surgical_safety_verified, status_operasi, module_permissions, before/after JSON',
  },
  {
    module: '3. Rekam Medis (Tree 1 OpenEMR)',
    laravelModel: 'Encounter / VitalSign / SoapNote',
    mysqlTable: 'encounters, vital_signs, soap_notes',
    openEmrEquivalent: 'form_encounter, form_vitals, form_soap',
    keyColumns: 'encounter_number, jenis_encounter, bps/bpd/spo2/bmi, subjective/objective/assessment/plan',
  },
  {
    module: '3. Masalah Medis & Resep (Tree 1 OpenEMR)',
    laravelModel: 'PatientIssue / Prescription',
    mysqlTable: 'patient_issues, prescriptions',
    openEmrEquivalent: 'lists + prescriptions',
    keyColumns: 'type (medical_problem/allergy/medication/surgery), diagnosis_code (ICD-10), drug_name, dosage',
  },
  {
    module: '3. Layanan Medis & Penagihan (Tree 1)',
    laravelModel: 'MedicalService / EncounterService',
    mysqlTable: 'medical_services, encounter_services',
    openEmrEquivalent: 'codes + billing Fee Sheet',
    keyColumns: 'code, category, unit_price, discount, total_price, billing_status',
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
    id: 'online-layanan',
    group: 'Antrean & Pendaftaran (Tree 2)',
    method: 'GET',
    path: '/api/layanan',
    controllerAction: 'Salina\\LayananController@index',
    description: 'Daftar poliklinik beserta jam praktik hari ini untuk langkah pertama pendaftaran online.',
  },
  {
    id: 'pendaftaran-cari',
    group: 'Antrean & Pendaftaran (Tree 2)',
    method: 'GET',
    path: '/api/pendaftaran/cari',
    controllerAction: 'Salina\\PendaftaranController@cari',
    description: 'Cari pendaftaran harian berdasarkan kode SLN-, nomor antrean, RM, NIK, atau nama pasien.',
  },
  {
    id: 'queues-call-next',
    group: 'Antrean & Pendaftaran (Tree 2)',
    method: 'POST',
    path: '/api/queues/call-next',
    controllerAction: 'Api\\QueueController@callNext',
    description: 'Memanggil pasien tervalidasi berikutnya secara atomik per poli dengan penguncian baris.',
    sampleBody: { department_id: 1 },
  },
  {
    id: 'igd-saran',
    group: 'Pelayanan Medis (Tree 3)',
    method: 'POST',
    path: '/api/igd/saran-triase',
    controllerAction: 'LayananMedis\\IgdTriageController@saranTriase',
    description: 'Hitung saran kategori triase BVA-1 dari TD, nadi, SpO2, dan skor GCS.',
    sampleBody: {
      tekanan_darah: '88/60',
      frekuensi_nadi: 132,
      spo2: 88,
      skor_gcs: 13,
    },
  },
  {
    id: 'kamar-bed',
    group: 'Pelayanan Medis (Tree 3)',
    method: 'GET',
    path: '/api/kamar-bed',
    controllerAction: 'LayananMedis\\KamarBedController@index',
    description: 'Peta 4-state kamar & bed ST-1 beserta kalkulasi BOR (%) dan ALOS (hari).',
  },
  {
    id: 'ruang-operasi',
    group: 'Pelayanan Medis (Tree 3)',
    method: 'GET',
    path: '/api/ruang-operasi',
    controllerAction: 'LayananMedis\\RuangOperasiController@index',
    description: 'Jadwal ruang operasi lengkap dengan status Surgical Safety Checklist.',
  },
  {
    id: 'patient-chart',
    group: 'Rekam Medis OpenEMR (Tree 1)',
    method: 'GET',
    path: '/api/patients/1/chart',
    controllerAction: 'Api\\MedicalRecordController@patientChart',
    description: 'Rekam medis longitudinal OpenEMR mencakup IGD, Rawat Inap & CPPT, dan Operasi.',
  },
  {
    id: 'encounter-show',
    group: 'Rekam Medis OpenEMR (Tree 1)',
    method: 'GET',
    path: '/api/encounters/1',
    controllerAction: 'Api\\EncounterController@show',
    description: 'Catatan kunjungan lengkap: tanda vital, SOAP, masalah pasien, resep, dan lembar biaya.',
  },
];

export const LARAVEL_ROUTES_SNIPPET = `<?php

use App\\Http\\Controllers\\Api\\EncounterController;
use App\\Http\\Controllers\\Api\\EncounterServiceController;
use App\\Http\\Controllers\\Api\\MedicalRecordController;
use App\\Http\\Controllers\\Api\\MedicalServiceController;
use App\\Http\\Controllers\\Api\\PatientController;
use App\\Http\\Controllers\\Api\\QueueController;
use App\\Http\\Controllers\\LayananMedis\\HakAksesController;
use App\\Http\\Controllers\\LayananMedis\\IgdTriageController;
use App\\Http\\Controllers\\LayananMedis\\KamarBedController;
use App\\Http\\Controllers\\LayananMedis\\RawatInapController;
use App\\Http\\Controllers\\LayananMedis\\RawatJalanController;
use App\\Http\\Controllers\\LayananMedis\\RuangOperasiController;
use App\\Http\\Controllers\\Salina\\AntrianController;
use App\\Http\\Controllers\\Salina\\LayananController;
use App\\Http\\Controllers\\Salina\\PendaftaranController;
use App\\Http\\Controllers\\Salina\\PortalController;
use Illuminate\\Support\\Facades\\Route;

// Tree 2: Pendaftaran Online, Portal Pasien & Antrean Resepsionis
Route::get('layanan', [LayananController::class, 'index']);
Route::get('layanan/{id}/tanggal', [LayananController::class, 'tanggal']);
Route::get('layanan/{id}/dokter', [LayananController::class, 'dokter']);
Route::get('jadwal/{id}/slot', [LayananController::class, 'slot']);
Route::post('pendaftaran/verifikasi-pasien', [PendaftaranController::class, 'verifikasiPasien']);
Route::post('pendaftaran', [PendaftaranController::class, 'store']);
Route::get('pendaftaran/cari', [PendaftaranController::class, 'cari']);
Route::post('pendaftaran/{id}/validasi', [PendaftaranController::class, 'validasi']);
Route::post('antrian/{id}/panggil', [AntrianController::class, 'panggil']);
Route::post('antrian/{id}/lewati', [AntrianController::class, 'lewati']);
Route::post('antrian/{id}/batal', [AntrianController::class, 'batal']);
Route::post('portal/login', [PortalController::class, 'login']);
Route::post('portal/perubahan-data', [PortalController::class, 'ajukanPerubahanData']);

// Tree 3: Pelayanan Medis, Kamar Bed, Ruang Operasi & Hak Akses
Route::post('igd/saran-triase', [IgdTriageController::class, 'saranTriase']);
Route::apiResource('igd', IgdTriageController::class)->only(['index', 'store']);
Route::patch('igd/{id}/disposisi', [IgdTriageController::class, 'disposisi']);
Route::post('rawat-jalan/{id}/selesai', [RawatJalanController::class, 'selesai']);
Route::get('kamar-bed', [KamarBedController::class, 'index']);
Route::patch('kamar-bed/{id}/status', [KamarBedController::class, 'ubahStatus']);
Route::get('rawat-inap', [RawatInapController::class, 'index']);
Route::post('rawat-inap/admisi', [RawatInapController::class, 'admisi']);
Route::patch('rawat-inap/{id}/rencana-pulang', [RawatInapController::class, 'rencanaPulang']);
Route::patch('rawat-inap/{id}/pulang', [RawatInapController::class, 'pulang']);
Route::patch('rawat-inap/{id}/mutasi', [RawatInapController::class, 'mutasi']);
Route::post('rawat-inap/{id}/cppt', [RawatInapController::class, 'tambahCppt']);
Route::apiResource('ruang-operasi', RuangOperasiController::class)->only(['index', 'store']);
Route::patch('ruang-operasi/{id}/checklist', [RuangOperasiController::class, 'checklist']);
Route::patch('ruang-operasi/{id}/status', [RuangOperasiController::class, 'ubahStatus']);
Route::get('hak-akses', [HakAksesController::class, 'index']);
Route::put('hak-akses/{id}', [HakAksesController::class, 'update']);
Route::get('audit-log', [HakAksesController::class, 'auditLog']);

// Tree 1: Rekam Medis OpenEMR & Katalog Layanan Medis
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
Route::delete('encounter-services/{encounterService}', [EncounterServiceController::class, 'destroy']);`;
