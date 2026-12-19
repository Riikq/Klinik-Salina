export type StaffRole = 'admin' | 'doctor' | 'nurse' | 'receptionist' | 'manager';

export type Gender = 'male' | 'female' | 'other';

export type QueuePriority = 'normal' | 'urgent';

export type QueueStatus =
  | 'waiting'
  | 'called'
  | 'in_consultation'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type RegistrationStatus = 'menunggu' | 'terdaftar' | 'selesai' | 'dibatalkan';
export type RegistrationType = 'online' | 'offline';

export type EncounterStatus = 'open' | 'closed' | 'cancelled';
export type EncounterType = 'ambulatory' | 'Emergency' | 'Rawat Jalan' | 'Rawat Inap' | 'Operasi';
export type EncounterSensitivity = 'normal' | 'high';

export type IssueType = 'medical_problem' | 'allergy' | 'medication' | 'surgery';
export type IssueSeverity = 'mild' | 'moderate' | 'severe';

export type ServiceCategory =
  | 'consultation'
  | 'procedure'
  | 'laboratory'
  | 'radiology'
  | 'nursing';

export type BillingStatus = 'unbilled' | 'billed' | 'paid';

export type TriageCategory = 'merah' | 'kuning' | 'hijau' | 'hitam';
export type IgdDisposition =
  | 'Ditangani IGD'
  | 'Rawat Jalan'
  | 'Transfer Rawat Inap'
  | 'Rujuk Ruang Operasi'
  | 'Pulang';

export type BedStatus = 'Kosong' | 'Terisi' | 'Dibersihkan' | 'Pemeliharaan';
export type InpatientStatus = 'Dirawat' | 'Rencana Pulang' | 'Selesai / Pulang';

export type SurgeryStatus =
  | 'Terjadwal'
  | 'Berlangsung'
  | 'Pasca Operasi - RR'
  | 'Selesai'
  | 'Dibatalkan';

export type ModulePermissionKey =
  | 'antrian.lihat'
  | 'antrian.kelola'
  | 'pendaftaran.validasi'
  | 'pasien.lihat'
  | 'pasien.kelola'
  | 'jadwal.lihat'
  | 'igd'
  | 'rawat_jalan'
  | 'rawat_inap'
  | 'ruang_operasi'
  | 'validasi_operasi';

export interface Department {
  id: number;
  code: string;
  name: string;
  description?: string;
  is_active: boolean;
}

export interface ClinicLocation {
  id: number;
  nama_lokasi: string;
  jenis_lokasi: 'Poliklinik' | 'IGD' | 'Bed' | 'Ruang Operasi';
  alamat: string;
  status: 'active' | 'inactive';
}

export interface StaffUser {
  id: number;
  name: string;
  username?: string;
  email: string;
  role: StaffRole;
  jabatan: string;
  specialization: string | null;
  license_number: string | null;
  department_id: number | null;
  status_akun?: 'aktif' | 'nonaktif';
  permissions: ModulePermissionKey[];
}

export interface Patient {
  id: number;
  mrn: string;
  national_id: string | null;
  first_name: string;
  last_name: string;
  dob: string;
  gender: Gender;
  blood_type: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  status?: 'active' | 'inactive';
  created_at: string;
  updated_at: string;
}

export interface PatientIssue {
  id: number;
  patient_id: number;
  encounter_id: number | null;
  type: IssueType;
  title: string;
  diagnosis_code: string | null;
  begdate: string | null;
  enddate: string | null;
  severity: IssueSeverity | null;
  reaction: string | null;
  comments: string | null;
  is_active: boolean;
  created_at: string;
}

export interface VitalSign {
  id: number;
  encounter_id: number;
  patient_id: number;
  recorded_by: number;
  recorded_at: string;
  bps: number | null;
  bpd: number | null;
  pulse: number | null;
  respiration: number | null;
  temperature: number | null;
  temp_method: string | null;
  oxygen_saturation: number | null;
  gcs?: number | null;
  weight_kg: number | null;
  height_cm: number | null;
  bmi: number | null;
  notes: string | null;
  recorder?: Pick<StaffUser, 'id' | 'name'>;
}

export interface SoapNote {
  id: number;
  encounter_id: number;
  provider_id: number;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  icd10_code: string | null;
  created_at: string;
  provider?: Pick<StaffUser, 'id' | 'name'>;
}

export interface Prescription {
  id: number;
  encounter_id: number;
  patient_id: number;
  provider_id: number;
  drug_name: string;
  dosage: string;
  form: string | null;
  route: string | null;
  frequency: string;
  quantity: number;
  refills: number;
  instructions: string | null;
  start_date: string;
  created_at: string;
  provider?: Pick<StaffUser, 'id' | 'name'>;
}

export interface MedicationCatalogItem {
  id: number;
  nama_obat: string;
  kekuatan_obat: string;
  bentuk_obat: string;
}

export interface MedicalService {
  id: number;
  code: string;
  name: string;
  category: ServiceCategory;
  description: string | null;
  price: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EncounterService {
  id: number;
  encounter_id: number;
  medical_service_id: number;
  provider_id: number | null;
  quantity: number;
  unit_price: number;
  discount: number;
  total_price: number;
  clinical_notes: string | null;
  billing_status: BillingStatus;
  created_at: string;
  service?: MedicalService;
  provider?: Pick<StaffUser, 'id' | 'name'>;
}

// -------- Tree 2: Jadwal, Slot, Pendaftaran, Antrian & Portal Pasien --------
export interface PracticeSchedule {
  id: number;
  department_id: number;
  doctor_id: number;
  location_id: number;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  status: 'active' | 'inactive';
  department?: Department;
  doctor?: Pick<StaffUser, 'id' | 'name' | 'specialization'>;
  location?: ClinicLocation;
  slots?: PracticeSlot[];
  kuota_total?: number;
  kuota_terpakai?: number;
}

export interface PracticeSlot {
  id: number;
  schedule_id: number;
  waktu_mulai: string;
  waktu_selesai: string;
  status: 'free' | 'busy' | 'busy-unavailable';
  pendaftar?: string[];
}

export interface RegistrationRecord {
  id: number;
  kode_pendaftaran: string;
  patient_id: number;
  schedule_id: number;
  slot_id: number;
  tanggal_kunjungan: string;
  jenis_pendaftaran: RegistrationType;
  status_pendaftaran: RegistrationStatus;
  waktu_daftar: string;
  waktu_checkin: string | null;
  validated_by: number | null;
  waktu_batal: string | null;
  alasan_batal: string | null;
  keluhan: string | null;
  bpjs_verified?: boolean;
}

export interface QueueHistoryEntry {
  id: number;
  queue_id: number;
  status: QueueStatus;
  skipped?: boolean;
  waktu_perubahan: string;
  diubah_oleh: number;
  actor_name?: string;
}

export interface PatientChangeTask {
  id: number;
  patient_id: number;
  pesan: string;
  status: 'requested' | 'completed';
  handled_by: number | null;
  created_at: string;
  completed_at: string | null;
  patient_name?: string;
  patient_mrn?: string;
}

export interface QueueEntry {
  id: number;
  patient_id: number;
  department_id: number;
  doctor_id: number | null;
  pendaftaran_id?: number | null;
  schedule_id?: number | null;
  slot_id?: number | null;
  queue_date: string;
  queue_number: number;
  queue_code: string;
  priority: QueuePriority;
  status: QueueStatus;
  skipped?: boolean;
  visit_reason: string | null;
  called_at: string | null;
  completed_at: string | null;
  created_at: string;
  patient?: Pick<
    Patient,
    'id' | 'mrn' | 'first_name' | 'last_name' | 'dob' | 'gender' | 'blood_type' | 'insurance_provider' | 'insurance_number' | 'national_id'
  >;
  department?: Department;
  doctor?: Pick<StaffUser, 'id' | 'name' | 'specialization'> | null;
  encounter_id?: number | null;
  pendaftaran?: RegistrationRecord | null;
  jam_kunjungan?: { mulai: string; selesai: string } | null;
  lokasi?: string | null;
  history?: QueueHistoryEntry[];
}

export interface Encounter {
  id: number;
  encounter_number: string;
  patient_id: number;
  queue_id: number | null;
  department_id: number;
  provider_id: number;
  location_id?: number | null;
  jenis_encounter?: EncounterType;
  encounter_date: string;
  onset_date: string | null;
  reason: string | null;
  sensitivity: EncounterSensitivity;
  status: EncounterStatus;
  waktu_selesai?: string | null;
  created_at: string;
  patient?: Patient & { issues?: PatientIssue[] };
  department?: Department;
  provider?: Pick<StaffUser, 'id' | 'name' | 'specialization'>;
  vital_signs?: VitalSign[];
  soap_notes?: SoapNote[];
  issues?: PatientIssue[];
  prescriptions?: Prescription[];
  encounter_services?: EncounterService[];
}

export interface PatientChart extends Patient {
  issues: PatientIssue[];
  vital_signs: VitalSign[];
  prescriptions: Prescription[];
  encounters: Encounter[];
  igd_records?: IgdTriageRecord[];
  inpatient_records?: InpatientAdmission[];
  cppt_entries?: CpptEntry[];
  surgery_records?: SurgerySchedule[];
}

// -------- Tree 3: IGD, Rawat Inap & Bed, Ruang Operasi, Audit Log --------
export interface IgdTriageRecord {
  id: number;
  encounter_id: number;
  patient_id: number;
  waktu_triase: string;
  kategori: TriageCategory;
  prioritas: 'P0' | 'P1' | 'P2' | 'P3';
  keluhan_utama: string;
  tindakan_awal: string;
  status_lanjut: IgdDisposition;
  kategori_saran: TriageCategory | null;
  perlu_penilaian_manual: boolean;
  override: boolean;
  alasan_override: string | null;
  penentu_klinis: string;
  dicatat_oleh: number;
  peringatan_kritis: boolean;
  vital: {
    tekanan_darah: string;
    bps: number;
    bpd: number;
    nadi: number;
    suhu: number | null;
    spo2: number | null;
    gcs: number | null;
  };
  patient?: Pick<Patient, 'id' | 'mrn' | 'first_name' | 'last_name' | 'dob' | 'gender'>;
}

export interface BedInfo {
  id_location: number;
  nama: string;
  status: BedStatus;
  updated_at: string | null;
  pasien: {
    id_ranap: number;
    id_pasien: number;
    nama: string;
    rm: string;
    masuk: string;
    diagnosis_masuk: string;
    status_rawat_inap: InpatientStatus;
  } | null;
}

export interface InpatientAdmission {
  id: number;
  encounter_id: number;
  patient_id: number;
  location_id: number;
  tanggal_masuk: string;
  tanggal_keluar: string | null;
  diagnosis_masuk: string;
  status_rawat_inap: InpatientStatus;
  bed_nama?: string;
  patient?: Pick<Patient, 'id' | 'mrn' | 'first_name' | 'last_name' | 'dob' | 'gender'>;
  cppt?: CpptEntry[];
}

export interface CpptEntry {
  id: number;
  inpatient_id: number;
  encounter_id: number;
  practitioner_id: number;
  waktu_catat: string;
  penulis: string;
  subjektif: string;
  objektif: string;
  asesmen: string;
  perencanaan: string;
  instruksi: string | null;
}

export interface SurgerySchedule {
  id: number;
  encounter_id: number;
  patient_id: number;
  location_id: number;
  dokter_bedah_id: number;
  dokter_anestesi_id: number | null;
  waktu_mulai: string;
  waktu_selesai: string;
  jenis_operasi: string;
  status_operasi: SurgeryStatus;
  catatan: string | null;
  surgical_safety_verified: boolean;
  verified_by: number | null;
  verified_at: string | null;
  ruang?: string;
  pasien_nama?: string;
  pasien_rm?: string;
  dokter_bedah_nama?: string;
  dokter_anestesi_nama?: string | null;
}

export interface AuditLogEntry {
  id: number;
  id_users_pegawai: number | null;
  nama_pengguna: string;
  id_pasien: number | null;
  id_encounter: number | null;
  nama_tabel: string;
  id_record: string | null;
  jenis_aktivitas: string;
  data_sebelum: unknown;
  data_sesudah: unknown;
  waktu_aktivitas: string;
  keterangan: string;
}

export interface FeeSheetSummary {
  subtotal: string;
  total_discount: string;
  grand_total: string;
  unpaid_count: number;
  paid_count: number;
}

export interface ClinicAiReviewResult {
  model: string;
  thinking_level: string;
  output_text: string;
  thought_summary: string;
}

export interface Icd10Suggestion {
  code: string;
  description: string;
  rationale: string;
}

export interface TriageSuggestion {
  priority: QueuePriority;
  department_code: string;
  rationale: string;
}

export type AppView =
  | 'queue'
  | 'booking'
  | 'igd'
  | 'rawat-jalan'
  | 'rawat-inap'
  | 'ruang-operasi'
  | 'patients'
  | 'patient-chart'
  | 'encounter'
  | 'services'
  | 'hak-akses'
  | 'api';
