import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Department,
  Encounter,
  EncounterService,
  MedicalService,
  Patient,
  PatientIssue,
  Prescription,
  QueueEntry,
  SoapNote,
  StaffUser,
  VitalSign,
} from '../src/types/clinic';

export interface ClinicDatabase {
  departments: Department[];
  users: StaffUser[];
  patients: Patient[];
  queues: QueueEntry[];
  encounters: Encounter[];
  vital_signs: VitalSign[];
  soap_notes: SoapNote[];
  patient_issues: PatientIssue[];
  prescriptions: Prescription[];
  medical_services: MedicalService[];
  encounter_services: EncounterService[];
  counters: Record<string, number>;
}

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'clinic-db.json');

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowIso(): string {
  return new Date().toISOString();
}

function minutesAgoIso(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function buildSeedDatabase(): ClinicDatabase {
  const today = getTodayIsoDate();

  const departments: Department[] = [
    { id: 1, code: 'GEN', name: 'Poli Umum', is_active: true },
    { id: 2, code: 'DEN', name: 'Poli Gigi', is_active: true },
    { id: 3, code: 'PED', name: 'Poli Anak', is_active: true },
  ];

  const users: StaffUser[] = [
    {
      id: 1,
      name: 'dr. Andi Pratama',
      email: 'dokter@klinik.test',
      role: 'doctor',
      specialization: 'Dokter Umum',
      license_number: 'STR-123456',
      department_id: 1,
    },
    {
      id: 2,
      name: 'drg. Siti Rahma',
      email: 'siti.rahma@klinik.test',
      role: 'doctor',
      specialization: 'Dokter Gigi',
      license_number: 'STR-209412',
      department_id: 2,
    },
    {
      id: 3,
      name: 'dr. Budi Santoso, Sp.A',
      email: 'budi.santoso@klinik.test',
      role: 'doctor',
      specialization: 'Spesialis Anak',
      license_number: 'STR-318804',
      department_id: 3,
    },
    {
      id: 4,
      name: 'Ns. Dewi Lestari',
      email: 'dewi.perawat@klinik.test',
      role: 'nurse',
      specialization: 'Perawat Triase',
      license_number: 'STR-442190',
      department_id: 1,
    },
  ];

  const patients: Patient[] = [
    {
      id: 1,
      mrn: 'MRN-20261102-K8A1',
      national_id: '3174011405900003',
      first_name: 'Raka',
      last_name: 'Wijaya',
      dob: '1990-05-14',
      gender: 'male',
      blood_type: 'O+',
      phone: '0812-8841-2201',
      email: 'raka.wijaya@example.id',
      address: 'Jl. Kemang Raya No. 42, Jakarta Selatan',
      emergency_contact_name: 'Dina Wijaya',
      emergency_contact_phone: '0812-8841-2209',
      insurance_provider: 'BPJS Kesehatan',
      insurance_number: '0002148893102',
      created_at: '2026-11-02T08:15:00.000Z',
      updated_at: '2026-11-02T08:15:00.000Z',
    },
    {
      id: 2,
      mrn: 'MRN-20261114-P4M2',
      national_id: '3174025808860011',
      first_name: 'Ratna',
      last_name: 'Puspita',
      dob: '1986-08-18',
      gender: 'female',
      blood_type: 'A+',
      phone: '0813-5520-9142',
      email: 'ratna.puspita@example.id',
      address: 'Jl. Tebet Barat Dalam No. 17, Jakarta Selatan',
      emergency_contact_name: 'Hendra Puspita',
      emergency_contact_phone: '0813-5520-9100',
      insurance_provider: 'Prudential Health',
      insurance_number: 'PRU-88412093',
      created_at: '2026-11-14T09:20:00.000Z',
      updated_at: '2026-11-14T09:20:00.000Z',
    },
    {
      id: 3,
      mrn: 'MRN-20261129-D7C9',
      national_id: '3275031102190005',
      first_name: 'Fajar',
      last_name: 'Nugroho',
      dob: '2019-02-11',
      gender: 'male',
      blood_type: 'B+',
      phone: '0815-7703-4421',
      email: 'ibu.fajar@example.id',
      address: 'Jl. Bintaro Utama Blok E2, Tangerang Selatan',
      emergency_contact_name: 'Sri Nugroho',
      emergency_contact_phone: '0815-7703-4421',
      insurance_provider: 'BPJS Kesehatan',
      insurance_number: '0003398120441',
      created_at: '2026-11-29T10:05:00.000Z',
      updated_at: '2026-11-29T10:05:00.000Z',
    },
    {
      id: 4,
      mrn: 'MRN-20261204-L2R5',
      national_id: '3171042309720002',
      first_name: 'Bambang',
      last_name: 'Sutrisno',
      dob: '1972-09-23',
      gender: 'male',
      blood_type: 'AB+',
      phone: '0811-9402-6618',
      email: 'bambang.s@example.id',
      address: 'Jl. Menteng Dalam No. 9, Jakarta Pusat',
      emergency_contact_name: 'Yuli Sutrisno',
      emergency_contact_phone: '0811-9402-6619',
      insurance_provider: 'Allianz SmartHealth',
      insurance_number: 'ALZ-44109821',
      created_at: '2026-12-04T07:50:00.000Z',
      updated_at: '2026-12-04T07:50:00.000Z',
    },
    {
      id: 5,
      mrn: 'MRN-20261211-V9E4',
      national_id: '3173056201980008',
      first_name: 'Alya',
      last_name: 'Maharani',
      dob: '1998-01-22',
      gender: 'female',
      blood_type: 'O-',
      phone: '0817-2209-3188',
      email: 'alya.maharani@example.id',
      address: 'Jl. Radio Dalam Raya No. 64, Jakarta Selatan',
      emergency_contact_name: 'Tariq Maharani',
      emergency_contact_phone: '0817-2209-3189',
      insurance_provider: 'Umum / Tunai',
      insurance_number: null,
      created_at: '2026-12-11T13:12:00.000Z',
      updated_at: '2026-12-11T13:12:00.000Z',
    },
  ];

  const medical_services: MedicalService[] = [
    {
      id: 1,
      code: 'CONS-01',
      name: 'Konsultasi Dokter Umum',
      category: 'consultation',
      description: 'Pemeriksaan fisik dan konsultasi dokter umum rawat jalan.',
      price: 150000,
      is_active: true,
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 2,
      code: 'CONS-DEN',
      name: 'Konsultasi & Scaling Gigi',
      category: 'consultation',
      description: 'Pemeriksaan rongga mulut, odontogram, dan pembersihan karang gigi ultrasonik.',
      price: 275000,
      is_active: true,
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 3,
      code: 'CONS-PED',
      name: 'Konsultasi Dokter Spesialis Anak',
      category: 'consultation',
      description: 'Pemantauan tumbuh kembang anak dan pemeriksaan klinis pediatrik.',
      price: 185000,
      is_active: true,
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 4,
      code: 'LAB-CBC',
      name: 'Pemeriksaan Darah Lengkap',
      category: 'laboratory',
      description: 'Hemoglobin, hematokrit, leukosit, hitung jenis, dan trombosit.',
      price: 120000,
      is_active: true,
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 5,
      code: 'LAB-HBA1C',
      name: 'Pemeriksaan HbA1c',
      category: 'laboratory',
      description: 'Pemantauan rata-rata gula darah selama 3 bulan terakhir.',
      price: 165000,
      is_active: true,
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 6,
      code: 'PROC-WOUND',
      name: 'Perawatan & Ganti Balut Luka',
      category: 'procedure',
      description: 'Irigasi steril, debridemen ringan, dan pemasangan balutan luka.',
      price: 85000,
      is_active: true,
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 7,
      code: 'RAD-CXR',
      name: 'Rontgen Thorax (Posisi PA)',
      category: 'radiology',
      description: 'Radiografi toraks digital posisi posterior-anterior beserta pembacaan.',
      price: 210000,
      is_active: true,
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 8,
      code: 'NURS-NEB',
      name: 'Terapi Nebulisasi',
      category: 'nursing',
      description: 'Pemberian terapi inhalasi bronkodilator per sesi.',
      price: 65000,
      is_active: true,
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-10-01T08:00:00.000Z',
    },
  ];

  const queues: QueueEntry[] = [
    {
      id: 1,
      patient_id: 1,
      department_id: 1,
      doctor_id: 1,
      queue_date: today,
      queue_number: 1,
      queue_code: 'GEN-001',
      priority: 'normal',
      status: 'in_consultation',
      visit_reason: 'Batuk kering menetap dan demam ringan sejak 3 hari',
      called_at: minutesAgoIso(42),
      completed_at: null,
      created_at: minutesAgoIso(65),
    },
    {
      id: 2,
      patient_id: 4,
      department_id: 1,
      doctor_id: 1,
      queue_date: today,
      queue_number: 2,
      queue_code: 'GEN-002',
      priority: 'urgent',
      status: 'waiting',
      visit_reason: 'Tekanan darah tinggi (170/100) disertai sakit kepala bagian belakang',
      called_at: null,
      completed_at: null,
      created_at: minutesAgoIso(34),
    },
    {
      id: 3,
      patient_id: 5,
      department_id: 1,
      doctor_id: 1,
      queue_date: today,
      queue_number: 3,
      queue_code: 'GEN-003',
      priority: 'normal',
      status: 'waiting',
      visit_reason: 'Kontrol ganti perban luka robek di lengan kiri bawah',
      called_at: null,
      completed_at: null,
      created_at: minutesAgoIso(22),
    },
    {
      id: 4,
      patient_id: 2,
      department_id: 2,
      doctor_id: 2,
      queue_date: today,
      queue_number: 1,
      queue_code: 'DEN-001',
      priority: 'normal',
      status: 'called',
      visit_reason: 'Gigi geraham bawah ngilu saat minum air dingin',
      called_at: minutesAgoIso(8),
      completed_at: null,
      created_at: minutesAgoIso(49),
    },
    {
      id: 5,
      patient_id: 3,
      department_id: 3,
      doctor_id: 3,
      queue_date: today,
      queue_number: 1,
      queue_code: 'PED-001',
      priority: 'normal',
      status: 'completed',
      visit_reason: 'Kontrol rutin anak dan evaluasi pertumbuhan',
      called_at: minutesAgoIso(95),
      completed_at: minutesAgoIso(68),
      created_at: minutesAgoIso(110),
    },
  ];

  const encounters: Encounter[] = [
    {
      id: 1,
      encounter_number: `ENC-${today.replaceAll('-', '')}0900-A1F`,
      patient_id: 1,
      queue_id: 1,
      department_id: 1,
      provider_id: 1,
      encounter_date: minutesAgoIso(40),
      onset_date: new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10),
      reason: 'Batuk kering menetap dan demam ringan sejak 3 hari',
      sensitivity: 'normal',
      status: 'open',
      created_at: minutesAgoIso(40),
    },
    {
      id: 2,
      encounter_number: `ENC-${today.replaceAll('-', '')}0815-P3B`,
      patient_id: 3,
      queue_id: 5,
      department_id: 3,
      provider_id: 3,
      encounter_date: minutesAgoIso(92),
      onset_date: today,
      reason: 'Kontrol rutin anak dan evaluasi pertumbuhan',
      sensitivity: 'normal',
      status: 'closed',
      created_at: minutesAgoIso(92),
    },
    {
      id: 3,
      encounter_number: 'ENC-202612041030-H7K',
      patient_id: 4,
      queue_id: null,
      department_id: 1,
      provider_id: 1,
      encounter_date: '2026-12-04T10:30:00.000Z',
      onset_date: '2026-11-28',
      reason: 'Kontrol hipertensi dan perpanjangan resep obat rutin',
      sensitivity: 'normal',
      status: 'closed',
      created_at: '2026-12-04T10:30:00.000Z',
    },
  ];

  const vital_signs: VitalSign[] = [
    {
      id: 1,
      encounter_id: 1,
      patient_id: 1,
      recorded_by: 4,
      recorded_at: minutesAgoIso(36),
      bps: 122,
      bpd: 78,
      pulse: 86,
      respiration: 18,
      temperature: 37.9,
      temp_method: 'Timpanik',
      oxygen_saturation: 98,
      weight_kg: 72,
      height_cm: 174,
      bmi: 23.78,
      notes: 'Tampak eritema ringan pada faring saat triase.',
    },
    {
      id: 2,
      encounter_id: 2,
      patient_id: 3,
      recorded_by: 4,
      recorded_at: minutesAgoIso(90),
      bps: 98,
      bpd: 62,
      pulse: 94,
      respiration: 22,
      temperature: 36.6,
      temp_method: 'Aksila',
      oxygen_saturation: 99,
      weight_kg: 22.5,
      height_cm: 121,
      bmi: 15.37,
      notes: 'Laju pertumbuhan normal sesuai persentil ke-50.',
    },
    {
      id: 3,
      encounter_id: 3,
      patient_id: 4,
      recorded_by: 4,
      recorded_at: '2026-12-04T10:35:00.000Z',
      bps: 148,
      bpd: 92,
      pulse: 78,
      respiration: 16,
      temperature: 36.7,
      temp_method: 'Oral',
      oxygen_saturation: 97,
      weight_kg: 81.5,
      height_cm: 169,
      bmi: 28.54,
      notes: 'Pasien lupa meminum dosis obat antihipertensi pagi sebelum kontrol.',
    },
  ];

  const soap_notes: SoapNote[] = [
    {
      id: 1,
      encounter_id: 1,
      provider_id: 1,
      subjective:
        'Laki-laki 36 tahun mengeluhkan batuk tidak berdahak dan demam ringan (hingga 38,1°C) selama 3 hari. Disertai lemas ringan dan nyeri tenggorokan. Menyangkal sesak napas, nyeri dada, atau batuk darah.',
      objective:
        'Compos mentis, tampak nyaman saat istirahat. TD 122/78, Nadi 86, Suhu 37,9°C, SpO2 98% udara ruang. Orofaring hiperemis ringan tanpa eksudat. Suara napas vesikuler kanan-kiri.',
      assessment: 'Infeksi saluran pernapasan atas akut (ISPA), kemungkinan besar etiologi virus.',
      plan: 'Hidrasi cukup dan istirahat. Paracetamol bila demam. Cek darah lengkap untuk menyingkirkan leukositosis bakteri. Edukasi tanda bahaya untuk kontrol ulang.',
      icd10_code: 'J06.9',
      created_at: minutesAgoIso(25),
    },
    {
      id: 2,
      encounter_id: 3,
      provider_id: 1,
      subjective: 'Kontrol hipertensi esensial. Mengeluhkan pusing ringan di pagi hari sesekali.',
      objective: 'TD 148/92, Nadi 78, IMT 28,54. Bunyi jantung S1/S2 reguler, tidak ada edema tungkai.',
      assessment: 'Hipertensi esensial, belum terkontrol optimal akibat kepatuhan minum obat tidak teratur.',
      plan: 'Lanjutkan Amlodipine 5 mg 1x1, edukasi diet rendah garam dan pencatatan TD harian. Kontrol ulang 2 minggu.',
      icd10_code: 'I10',
      created_at: '2026-12-04T10:55:00.000Z',
    },
  ];

  const patient_issues: PatientIssue[] = [
    {
      id: 1,
      patient_id: 1,
      encounter_id: 1,
      type: 'allergy',
      title: 'Amoxicillin / Penisilin',
      diagnosis_code: 'Z88.0',
      begdate: '2018-04-12',
      enddate: null,
      severity: 'severe',
      reaction: 'Urtikaria menyeluruh dan pembengkakan wajah',
      comments: 'Hindari seluruh golongan penisilin beta-laktam; pilih makrolida bila antibiotik diperlukan.',
      is_active: true,
      created_at: '2026-11-02T08:20:00.000Z',
    },
    {
      id: 2,
      patient_id: 1,
      encounter_id: null,
      type: 'medical_problem',
      title: 'Rinitis Alergi Musiman',
      diagnosis_code: 'J30.2',
      begdate: '2022-07-01',
      enddate: null,
      severity: 'mild',
      reaction: null,
      comments: 'Kambuh saat musim kemarau; ditangani dengan cetirizine bila perlu.',
      is_active: true,
      created_at: '2026-11-02T08:22:00.000Z',
    },
    {
      id: 3,
      patient_id: 4,
      encounter_id: 3,
      type: 'medical_problem',
      title: 'Hipertensi Esensial',
      diagnosis_code: 'I10',
      begdate: '2021-01-15',
      enddate: null,
      severity: 'moderate',
      reaction: null,
      comments: 'Saat ini mengonsumsi Amlodipine 5 mg sekali sehari.',
      is_active: true,
      created_at: '2026-12-04T10:40:00.000Z',
    },
    {
      id: 4,
      patient_id: 4,
      encounter_id: 3,
      type: 'medication',
      title: 'Tablet Amlodipine 5 mg',
      diagnosis_code: null,
      begdate: '2021-01-15',
      enddate: null,
      severity: null,
      reaction: null,
      comments: 'Diminum sekali sehari di pagi hari.',
      is_active: true,
      created_at: '2026-12-04T10:42:00.000Z',
    },
    {
      id: 5,
      patient_id: 2,
      encounter_id: null,
      type: 'allergy',
      title: 'Ibuprofen (OAINS)',
      diagnosis_code: 'Z88.6',
      begdate: '2020-09-03',
      enddate: null,
      severity: 'moderate',
      reaction: 'Nyeri ulu hati dan bronkospasme ringan',
      comments: 'Gunakan paracetamol untuk analgesik tindakan gigi.',
      is_active: true,
      created_at: '2026-11-14T09:30:00.000Z',
    },
  ];

  const prescriptions: Prescription[] = [
    {
      id: 1,
      encounter_id: 1,
      patient_id: 1,
      provider_id: 1,
      drug_name: 'Paracetamol',
      dosage: '500 mg',
      form: 'Tablet',
      route: 'Oral',
      frequency: '3 kali sehari bila demam',
      quantity: 12,
      refills: 0,
      instructions: 'Diminum sesudah makan jika suhu tubuh melebihi 37,8°C.',
      start_date: today,
      created_at: minutesAgoIso(20),
    },
    {
      id: 2,
      encounter_id: 1,
      patient_id: 1,
      provider_id: 1,
      drug_name: 'Dextromethorphan HBr',
      dosage: '15 mg',
      form: 'Sirup',
      route: 'Oral',
      frequency: '3 kali sehari',
      quantity: 1,
      refills: 0,
      instructions: '5 ml setiap 8 jam untuk meredakan batuk kering.',
      start_date: today,
      created_at: minutesAgoIso(19),
    },
    {
      id: 3,
      encounter_id: 3,
      patient_id: 4,
      provider_id: 1,
      drug_name: 'Amlodipine',
      dosage: '5 mg',
      form: 'Tablet',
      route: 'Oral',
      frequency: '1 kali sehari',
      quantity: 30,
      refills: 2,
      instructions: 'Diminum setiap pagi dengan air putih.',
      start_date: '2026-12-04',
      created_at: '2026-12-04T10:56:00.000Z',
    },
  ];

  const encounter_services: EncounterService[] = [
    {
      id: 1,
      encounter_id: 1,
      medical_service_id: 1,
      provider_id: 1,
      quantity: 1,
      unit_price: 150000,
      discount: 0,
      total_price: 150000,
      clinical_notes: 'Kunjungan rawat jalan umum',
      billing_status: 'unbilled',
      created_at: minutesAgoIso(18),
    },
    {
      id: 2,
      encounter_id: 1,
      medical_service_id: 4,
      provider_id: 1,
      quantity: 1,
      unit_price: 120000,
      discount: 0,
      total_price: 120000,
      clinical_notes: 'Evaluasi ISPA demam',
      billing_status: 'unbilled',
      created_at: minutesAgoIso(17),
    },
    {
      id: 3,
      encounter_id: 2,
      medical_service_id: 3,
      provider_id: 3,
      quantity: 1,
      unit_price: 185000,
      discount: 0,
      total_price: 185000,
      clinical_notes: 'Kontrol rutin selesai',
      billing_status: 'paid',
      created_at: minutesAgoIso(72),
    },
    {
      id: 4,
      encounter_id: 3,
      medical_service_id: 1,
      provider_id: 1,
      quantity: 1,
      unit_price: 150000,
      discount: 15000,
      total_price: 135000,
      clinical_notes: 'Diskon kontrol pasien rutin',
      billing_status: 'paid',
      created_at: '2026-12-04T10:58:00.000Z',
    },
  ];

  return {
    departments,
    users,
    patients,
    queues,
    encounters,
    vital_signs,
    soap_notes,
    patient_issues,
    prescriptions,
    medical_services,
    encounter_services,
    counters: {
      patients: 5,
      queues: 5,
      encounters: 3,
      vital_signs: 3,
      soap_notes: 2,
      patient_issues: 5,
      prescriptions: 3,
      medical_services: 8,
      encounter_services: 4,
    },
  };
}

let cachedDb: ClinicDatabase | null = null;

export function getDb(): ClinicDatabase {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      cachedDb = JSON.parse(raw) as ClinicDatabase;
      return cachedDb;
    } catch {
      // Fallback to fresh seed if JSON is corrupted
    }
  }
  cachedDb = buildSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: ClinicDatabase): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function nextId(db: ClinicDatabase, table: keyof ClinicDatabase['counters']): number {
  const next = (db.counters[table] ?? 0) + 1;
  db.counters[table] = next;
  return next;
}

export function randomCode(len: number): string {
  return crypto
    .randomBytes(len)
    .toString('hex')
    .slice(0, len)
    .toUpperCase();
}

export function timestamp(): string {
  return nowIso();
}
