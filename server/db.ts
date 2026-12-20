import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AuditLogEntry,
  BedStatus,
  ClinicLocation,
  CpptEntry,
  Department,
  Encounter,
  EncounterService,
  IgdTriageRecord,
  InpatientAdmission,
  MedicalService,
  MedicationCatalogItem,
  Patient,
  PatientChangeTask,
  PatientIssue,
  PracticeSchedule,
  PracticeSlot,
  Prescription,
  QueueEntry,
  QueueHistoryEntry,
  RegistrationRecord,
  SoapNote,
  StaffUser,
  SurgerySchedule,
  VitalSign,
} from '../src/types/clinic';

export interface BedStateRecord {
  id_location: number;
  status_bed: BedStatus;
  updated_at: string;
}

export interface ClinicDatabase {
  departments: Department[];
  locations: ClinicLocation[];
  users: StaffUser[];
  patients: Patient[];
  schedules: PracticeSchedule[];
  slots: PracticeSlot[];
  pendaftarans: RegistrationRecord[];
  queues: QueueEntry[];
  riwayat_antrians: QueueHistoryEntry[];
  tasks: PatientChangeTask[];
  encounters: Encounter[];
  vital_signs: VitalSign[];
  soap_notes: SoapNote[];
  patient_issues: PatientIssue[];
  prescriptions: Prescription[];
  medications: MedicationCatalogItem[];
  medical_services: MedicalService[];
  encounter_services: EncounterService[];
  igd_triages: IgdTriageRecord[];
  bed_statuses: BedStateRecord[];
  rawat_inaps: InpatientAdmission[];
  cppt_entries: CpptEntry[];
  ruang_operasis: SurgerySchedule[];
  audit_logs: AuditLogEntry[];
  counters: Record<string, number>;
}

// Tests and local instances can use an isolated JSON file without touching the
// checked-in demo database. The default keeps the existing app behavior.
const DB_FILE = path.resolve(
  process.env.SALINA_DB_FILE ?? path.join(process.cwd(), 'data', 'clinic-db.json'),
);
const DB_DIR = path.dirname(DB_FILE);

export function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysIsoDate(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function minutesAgoIso(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function buildSeedDatabase(): ClinicDatabase {
  const today = getTodayIsoDate();
  const yesterday = addDaysIsoDate(-1);
  const twoDaysAgo = addDaysIsoDate(-2);
  const ddmmyy = `${today.slice(8, 10)}${today.slice(5, 7)}${today.slice(2, 4)}`;

  const departments: Department[] = [
    {
      id: 1,
      code: 'U',
      name: 'Poli Umum',
      description: 'Pemeriksaan kesehatan umum, konsultasi penyakit akut & kronis.',
      is_active: true,
    },
    {
      id: 2,
      code: 'G',
      name: 'Poli Gigi',
      description: 'Konsultasi kesehatan gigi dan mulut, scaling, serta tambal gigi.',
      is_active: true,
    },
    {
      id: 3,
      code: 'A',
      name: 'Poli Anak',
      description: 'Tumbuh kembang anak, imunisasi, dan pemeriksaan pediatrik.',
      is_active: true,
    },
  ];

  const locations: ClinicLocation[] = [
    { id: 1, nama_lokasi: 'Ruang Poli Umum 1', jenis_lokasi: 'Poliklinik', alamat: 'Lt. 1 Sayap Barat', status: 'active' },
    { id: 2, nama_lokasi: 'Ruang Poli Gigi', jenis_lokasi: 'Poliklinik', alamat: 'Lt. 1 Sayap Timur', status: 'active' },
    { id: 3, nama_lokasi: 'Ruang Poli Anak', jenis_lokasi: 'Poliklinik', alamat: 'Lt. 1 Sayap Tengah', status: 'active' },
    { id: 4, nama_lokasi: 'IGD Utama', jenis_lokasi: 'IGD', alamat: 'Lt. 1 Pintu Darurat', status: 'active' },
    { id: 5, nama_lokasi: 'VIP-01', jenis_lokasi: 'Bed', alamat: 'Lt. 2 Rawat Inap VIP', status: 'active' },
    { id: 6, nama_lokasi: 'VIP-02', jenis_lokasi: 'Bed', alamat: 'Lt. 2 Rawat Inap VIP', status: 'active' },
    { id: 7, nama_lokasi: 'KLS1-01', jenis_lokasi: 'Bed', alamat: 'Lt. 2 Rawat Inap Kelas 1', status: 'active' },
    { id: 8, nama_lokasi: 'KLS1-02', jenis_lokasi: 'Bed', alamat: 'Lt. 2 Rawat Inap Kelas 1', status: 'active' },
    { id: 9, nama_lokasi: 'KLS2-01', jenis_lokasi: 'Bed', alamat: 'Lt. 2 Rawat Inap Kelas 2', status: 'active' },
    { id: 10, nama_lokasi: 'KLS2-02', jenis_lokasi: 'Bed', alamat: 'Lt. 2 Rawat Inap Kelas 2', status: 'active' },
    { id: 11, nama_lokasi: 'KLS3-01', jenis_lokasi: 'Bed', alamat: 'Lt. 2 Rawat Inap Kelas 3', status: 'active' },
    { id: 12, nama_lokasi: 'ISO-01', jenis_lokasi: 'Bed', alamat: 'Lt. 2 Ruang Isolasi', status: 'active' },
    { id: 13, nama_lokasi: 'OK-01', jenis_lokasi: 'Ruang Operasi', alamat: 'Lt. 3 Bedah Sentral', status: 'active' },
    { id: 14, nama_lokasi: 'OK-02', jenis_lokasi: 'Ruang Operasi', alamat: 'Lt. 3 Bedah Sentral', status: 'active' },
  ];

  const users: StaffUser[] = [
    {
      id: 1,
      name: 'dr. Andi Pratama',
      username: 'andi.pratama',
      email: 'dokter@klinik.test',
      role: 'manager',
      jabatan: 'Manager Umum',
      specialization: 'Dokter Umum',
      license_number: 'STR-123456',
      department_id: 1,
      status_akun: 'aktif',
      permissions: [
        'antrian.lihat',
        'antrian.kelola',
        'pendaftaran.validasi',
        'pasien.lihat',
        'pasien.kelola',
        'jadwal.lihat',
        'igd',
        'rawat_jalan',
        'rawat_inap',
        'ruang_operasi',
        'validasi_operasi',
      ],
    },
    {
      id: 2,
      name: 'drg. Siti Rahma',
      username: 'siti.rahma',
      email: 'siti.rahma@klinik.test',
      role: 'doctor',
      jabatan: 'Dokter Gigi',
      specialization: 'Dokter Gigi',
      license_number: 'STR-209412',
      department_id: 2,
      status_akun: 'aktif',
      permissions: ['antrian.lihat', 'pasien.lihat', 'rawat_jalan'],
    },
    {
      id: 3,
      name: 'dr. Budi Santoso, Sp.A',
      username: 'budi.santoso',
      email: 'budi.santoso@klinik.test',
      role: 'doctor',
      jabatan: 'Dokter Spesialis Anak',
      specialization: 'Spesialis Anak',
      license_number: 'STR-318804',
      department_id: 3,
      status_akun: 'aktif',
      permissions: ['antrian.lihat', 'pasien.lihat', 'rawat_jalan', 'rawat_inap'],
    },
    {
      id: 4,
      name: 'Ns. Dewi Lestari',
      username: 'dewi.lestari',
      email: 'dewi.perawat@klinik.test',
      role: 'nurse',
      jabatan: 'Perawat Triase & Bangsal',
      specialization: 'Perawat IGD',
      license_number: 'STR-442190',
      department_id: 1,
      status_akun: 'aktif',
      permissions: ['antrian.lihat', 'pasien.lihat', 'igd', 'rawat_inap'],
    },
    {
      id: 5,
      name: 'Rina Kartika',
      username: 'rina.resepsionis',
      email: 'resepsionis@klinik.test',
      role: 'receptionist',
      jabatan: 'Resepsionis',
      specialization: 'Admisi & Pendaftaran',
      license_number: 'ADM-1029',
      department_id: 1,
      status_akun: 'aktif',
      permissions: [
        'antrian.lihat',
        'antrian.kelola',
        'pendaftaran.validasi',
        'pasien.lihat',
        'pasien.kelola',
        'jadwal.lihat',
      ],
    },
    {
      id: 6,
      name: 'dr. Hendra Kusuma, Sp.B',
      username: 'hendra.bedah',
      email: 'hendra.bedah@klinik.test',
      role: 'doctor',
      jabatan: 'Dokter Bedah Umum',
      specialization: 'Spesialis Bedah',
      license_number: 'STR-559201',
      department_id: 1,
      status_akun: 'aktif',
      permissions: ['pasien.lihat', 'rawat_inap', 'ruang_operasi', 'validasi_operasi'],
    },
  ];

  const patients: Patient[] = [
    {
      id: 1,
      mrn: 'RM-000001',
      national_id: '3174011405900003',
      first_name: 'Raka',
      last_name: 'Wijaya',
      dob: '1990-05-14',
      gender: 'male',
      blood_type: 'O+',
      phone: '081288412201',
      email: 'raka.wijaya@example.id',
      address: 'Jl. Kemang Raya No. 42, Jakarta Selatan',
      emergency_contact_name: 'Dina Wijaya',
      emergency_contact_phone: '081288412209',
      insurance_provider: 'BPJS Kesehatan',
      insurance_number: '0002148893102',
      status: 'active',
      created_at: '2026-11-02T08:15:00.000Z',
      updated_at: '2026-11-02T08:15:00.000Z',
    },
    {
      id: 2,
      mrn: 'RM-000002',
      national_id: '3174025808860011',
      first_name: 'Ratna',
      last_name: 'Puspita',
      dob: '1986-08-18',
      gender: 'female',
      blood_type: 'A+',
      phone: '081355209142',
      email: 'ratna.puspita@example.id',
      address: 'Jl. Tebet Barat Dalam No. 17, Jakarta Selatan',
      emergency_contact_name: 'Hendra Puspita',
      emergency_contact_phone: '081355209100',
      insurance_provider: 'Prudential Health',
      insurance_number: 'PRU-88412093',
      status: 'active',
      created_at: '2026-11-14T09:20:00.000Z',
      updated_at: '2026-11-14T09:20:00.000Z',
    },
    {
      id: 3,
      mrn: 'RM-000003',
      national_id: '3275031102190005',
      first_name: 'Fajar',
      last_name: 'Nugroho',
      dob: '2019-02-11',
      gender: 'male',
      blood_type: 'B+',
      phone: '081577034421',
      email: 'ibu.fajar@example.id',
      address: 'Jl. Bintaro Utama Blok E2, Tangerang Selatan',
      emergency_contact_name: 'Sri Nugroho',
      emergency_contact_phone: '081577034421',
      insurance_provider: 'BPJS Kesehatan',
      insurance_number: '0003398120441',
      status: 'active',
      created_at: '2026-11-29T10:05:00.000Z',
      updated_at: '2026-11-29T10:05:00.000Z',
    },
    {
      id: 4,
      mrn: 'RM-000004',
      national_id: '3171042309720002',
      first_name: 'Bambang',
      last_name: 'Sutrisno',
      dob: '1972-09-23',
      gender: 'male',
      blood_type: 'AB+',
      phone: '081194026618',
      email: 'bambang.s@example.id',
      address: 'Jl. Menteng Dalam No. 9, Jakarta Pusat',
      emergency_contact_name: 'Yuli Sutrisno',
      emergency_contact_phone: '081194026619',
      insurance_provider: 'BPJS Kesehatan',
      insurance_number: '0001884209114',
      status: 'active',
      created_at: '2026-12-04T07:50:00.000Z',
      updated_at: '2026-12-04T07:50:00.000Z',
    },
    {
      id: 5,
      mrn: 'RM-000005',
      national_id: '3173056201980008',
      first_name: 'Alya',
      last_name: 'Maharani',
      dob: '1998-01-22',
      gender: 'female',
      blood_type: 'O-',
      phone: '081722093188',
      email: 'alya.maharani@example.id',
      address: 'Jl. Radio Dalam Raya No. 64, Jakarta Selatan',
      emergency_contact_name: 'Tariq Maharani',
      emergency_contact_phone: '081722093189',
      insurance_provider: 'Umum / Tunai',
      insurance_number: null,
      status: 'active',
      created_at: '2026-12-11T13:12:00.000Z',
      updated_at: '2026-12-11T13:12:00.000Z',
    },
  ];

  // Schedules + 30-min Slots for today + next 3 days (including evening slots for today)
  const schedules: PracticeSchedule[] = [];
  const slots: PracticeSlot[] = [];
  let schedId = 1;
  let slotId = 1;

  for (let dayOffset = 0; dayOffset < 4; dayOffset += 1) {
    const tgl = addDaysIsoDate(dayOffset);
    const configs = [
      { deptId: 1, docId: 1, locId: 1, start: '08:00', end: dayOffset === 0 ? '23:00' : '14:00' },
      { deptId: 2, docId: 2, locId: 2, start: '09:00', end: dayOffset === 0 ? '22:00' : '15:00' },
      { deptId: 3, docId: 3, locId: 3, start: '08:30', end: dayOffset === 0 ? '22:00' : '14:30' },
    ];
    for (const cfg of configs) {
      const currentSchedId = schedId++;
      schedules.push({
        id: currentSchedId,
        department_id: cfg.deptId,
        doctor_id: cfg.docId,
        location_id: cfg.locId,
        tanggal: tgl,
        waktu_mulai: cfg.start,
        waktu_selesai: cfg.end,
        status: 'active',
      });

      const [sh, sm] = cfg.start.split(':').map(Number);
      const [eh, em] = cfg.end.split(':').map(Number);
      let cursor = sh * 60 + sm;
      const limit = eh * 60 + em;
      while (cursor + 30 <= limit) {
        const next = cursor + 30;
        const f = (m: number) =>
          `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        const slotStart = `${tgl}T${f(cursor)}:00`;
        const slotEnd = `${tgl}T${f(next)}:00`;
        slots.push({
          id: slotId++,
          schedule_id: currentSchedId,
          waktu_mulai: slotStart,
          waktu_selesai: slotEnd,
          status: 'free',
        });
        cursor = next;
      }
    }
  }

  // Mark slots 1..5 on today's schedules as busy for initial registrations
  const findSlot = (scheduleId: number, index: number) => {
    const list = slots.filter((s) => s.schedule_id === scheduleId);
    const chosen = list[Math.min(index, list.length - 1)];
    if (chosen) chosen.status = 'busy';
    return chosen;
  };
  const s1 = findSlot(1, 0)!;
  const s2 = findSlot(1, 1)!;
  const s3 = findSlot(1, 2)!;
  const s4 = findSlot(2, 0)!;
  const s5 = findSlot(3, 0)!;

  const pendaftarans: RegistrationRecord[] = [
    {
      id: 1,
      kode_pendaftaran: `SLN-${ddmmyy}-001`,
      patient_id: 1,
      schedule_id: 1,
      slot_id: s1.id,
      tanggal_kunjungan: today,
      jenis_pendaftaran: 'online',
      status_pendaftaran: 'terdaftar',
      waktu_daftar: minutesAgoIso(70),
      waktu_checkin: minutesAgoIso(48),
      validated_by: 5,
      waktu_batal: null,
      alasan_batal: null,
      keluhan: 'Batuk kering menetap dan demam ringan sejak 3 hari',
      bpjs_verified: true,
    },
    {
      id: 2,
      kode_pendaftaran: `SLN-${ddmmyy}-002`,
      patient_id: 4,
      schedule_id: 1,
      slot_id: s2.id,
      tanggal_kunjungan: today,
      jenis_pendaftaran: 'online',
      status_pendaftaran: 'terdaftar',
      waktu_daftar: minutesAgoIso(40),
      waktu_checkin: minutesAgoIso(25),
      validated_by: 5,
      waktu_batal: null,
      alasan_batal: null,
      keluhan: 'Tekanan darah tinggi (170/100) disertai sakit kepala bagian belakang',
      bpjs_verified: true,
    },
    {
      id: 3,
      kode_pendaftaran: `SLN-${ddmmyy}-003`,
      patient_id: 5,
      schedule_id: 1,
      slot_id: s3.id,
      tanggal_kunjungan: today,
      jenis_pendaftaran: 'online',
      status_pendaftaran: 'menunggu',
      waktu_daftar: minutesAgoIso(22),
      waktu_checkin: null,
      validated_by: null,
      waktu_batal: null,
      alasan_batal: null,
      keluhan: 'Kontrol ganti perban luka robek di lengan kiri bawah',
      bpjs_verified: false,
    },
    {
      id: 4,
      kode_pendaftaran: `SLN-${ddmmyy}-004`,
      patient_id: 2,
      schedule_id: 2,
      slot_id: s4.id,
      tanggal_kunjungan: today,
      jenis_pendaftaran: 'offline',
      status_pendaftaran: 'terdaftar',
      waktu_daftar: minutesAgoIso(52),
      waktu_checkin: minutesAgoIso(35),
      validated_by: 5,
      waktu_batal: null,
      alasan_batal: null,
      keluhan: 'Gigi geraham bawah ngilu saat minum air dingin',
      bpjs_verified: false,
    },
    {
      id: 5,
      kode_pendaftaran: `SLN-${ddmmyy}-005`,
      patient_id: 3,
      schedule_id: 3,
      slot_id: s5.id,
      tanggal_kunjungan: today,
      jenis_pendaftaran: 'online',
      status_pendaftaran: 'selesai',
      waktu_daftar: minutesAgoIso(115),
      waktu_checkin: minutesAgoIso(105),
      validated_by: 5,
      waktu_batal: null,
      alasan_batal: null,
      keluhan: 'Kontrol rutin anak dan evaluasi pertumbuhan',
      bpjs_verified: true,
    },
  ];

  const queues: QueueEntry[] = [
    {
      id: 1,
      patient_id: 1,
      department_id: 1,
      doctor_id: 1,
      pendaftaran_id: 1,
      schedule_id: 1,
      slot_id: s1.id,
      queue_date: today,
      queue_number: 1,
      queue_code: 'U-001',
      priority: 'normal',
      status: 'in_consultation',
      skipped: false,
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
      pendaftaran_id: 2,
      schedule_id: 1,
      slot_id: s2.id,
      queue_date: today,
      queue_number: 2,
      queue_code: 'U-002',
      priority: 'urgent',
      status: 'waiting',
      skipped: false,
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
      pendaftaran_id: 3,
      schedule_id: 1,
      slot_id: s3.id,
      queue_date: today,
      queue_number: 3,
      queue_code: 'U-003',
      priority: 'normal',
      status: 'waiting',
      skipped: false,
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
      pendaftaran_id: 4,
      schedule_id: 2,
      slot_id: s4.id,
      queue_date: today,
      queue_number: 1,
      queue_code: 'G-001',
      priority: 'normal',
      status: 'called',
      skipped: false,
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
      pendaftaran_id: 5,
      schedule_id: 3,
      slot_id: s5.id,
      queue_date: today,
      queue_number: 1,
      queue_code: 'A-001',
      priority: 'normal',
      status: 'completed',
      skipped: false,
      visit_reason: 'Kontrol rutin anak dan evaluasi pertumbuhan',
      called_at: minutesAgoIso(95),
      completed_at: minutesAgoIso(68),
      created_at: minutesAgoIso(110),
    },
  ];

  const riwayat_antrians: QueueHistoryEntry[] = [
    { id: 1, queue_id: 1, status: 'waiting', waktu_perubahan: minutesAgoIso(65), diubah_oleh: 0, actor_name: 'Pasien / Sistem' },
    { id: 2, queue_id: 1, status: 'called', waktu_perubahan: minutesAgoIso(45), diubah_oleh: 5, actor_name: 'Rina Kartika' },
    { id: 3, queue_id: 1, status: 'in_consultation', waktu_perubahan: minutesAgoIso(42), diubah_oleh: 1, actor_name: 'dr. Andi Pratama' },
    { id: 4, queue_id: 2, status: 'waiting', waktu_perubahan: minutesAgoIso(34), diubah_oleh: 0, actor_name: 'Pasien / Sistem' },
    { id: 5, queue_id: 3, status: 'waiting', waktu_perubahan: minutesAgoIso(22), diubah_oleh: 0, actor_name: 'Pasien / Sistem' },
    { id: 6, queue_id: 4, status: 'waiting', waktu_perubahan: minutesAgoIso(49), diubah_oleh: 5, actor_name: 'Rina Kartika' },
    { id: 7, queue_id: 4, status: 'called', waktu_perubahan: minutesAgoIso(8), diubah_oleh: 5, actor_name: 'Rina Kartika' },
    { id: 8, queue_id: 5, status: 'waiting', waktu_perubahan: minutesAgoIso(110), diubah_oleh: 0, actor_name: 'Pasien / Sistem' },
    { id: 9, queue_id: 5, status: 'completed', waktu_perubahan: minutesAgoIso(68), diubah_oleh: 3, actor_name: 'dr. Budi Santoso, Sp.A' },
  ];

  const tasks: PatientChangeTask[] = [
    {
      id: 1,
      patient_id: 1,
      pesan: 'Mohon perbarui alamat domisili menjadi Jl. Kemang Timur No. 18, Jakarta Selatan.',
      status: 'requested',
      handled_by: null,
      created_at: minutesAgoIso(120),
      completed_at: null,
    },
  ];

  const medications: MedicationCatalogItem[] = [
    { id: 1, nama_obat: 'Paracetamol', kekuatan_obat: '500 mg', bentuk_obat: 'Tablet' },
    { id: 2, nama_obat: 'Amlodipine', kekuatan_obat: '5 mg', bentuk_obat: 'Tablet' },
    { id: 3, nama_obat: 'Amoxicillin', kekuatan_obat: '500 mg', bentuk_obat: 'Kapsul' },
    { id: 4, nama_obat: 'Cetirizine', kekuatan_obat: '10 mg', bentuk_obat: 'Tablet' },
    { id: 5, nama_obat: 'Omeprazole', kekuatan_obat: '20 mg', bentuk_obat: 'Kapsul' },
    { id: 6, nama_obat: 'Dextromethorphan HBr', kekuatan_obat: '15 mg', bentuk_obat: 'Sirup' },
    { id: 7, nama_obat: 'Salbutamol', kekuatan_obat: '2.5 mg/2.5 mL', bentuk_obat: 'Nebulizer' },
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

  const encounters: Encounter[] = [
    {
      id: 1,
      encounter_number: `ENC-${today.replaceAll('-', '')}0900-A1F`,
      patient_id: 1,
      queue_id: 1,
      department_id: 1,
      provider_id: 1,
      location_id: 1,
      jenis_encounter: 'Rawat Jalan',
      encounter_date: minutesAgoIso(40),
      onset_date: twoDaysAgo,
      reason: 'Batuk kering menetap dan demam ringan sejak 3 hari',
      sensitivity: 'normal',
      status: 'open',
      waktu_selesai: null,
      created_at: minutesAgoIso(40),
    },
    {
      id: 2,
      encounter_number: `ENC-${today.replaceAll('-', '')}0815-P3B`,
      patient_id: 3,
      queue_id: 5,
      department_id: 3,
      provider_id: 3,
      location_id: 3,
      jenis_encounter: 'Rawat Jalan',
      encounter_date: minutesAgoIso(92),
      onset_date: today,
      reason: 'Kontrol rutin anak dan evaluasi pertumbuhan',
      sensitivity: 'normal',
      status: 'closed',
      waktu_selesai: minutesAgoIso(68),
      created_at: minutesAgoIso(92),
    },
    {
      id: 3,
      encounter_number: 'ENC-202612041030-H7K',
      patient_id: 4,
      queue_id: null,
      department_id: 1,
      provider_id: 1,
      location_id: 1,
      jenis_encounter: 'Rawat Jalan',
      encounter_date: '2026-12-04T10:30:00.000Z',
      onset_date: '2026-11-28',
      reason: 'Kontrol hipertensi dan perpanjangan resep obat rutin',
      sensitivity: 'normal',
      status: 'closed',
      waktu_selesai: '2026-12-04T11:05:00.000Z',
      created_at: '2026-12-04T10:30:00.000Z',
    },
    {
      id: 4,
      encounter_number: `ENC-${today.replaceAll('-', '')}0710-IGD1`,
      patient_id: 4,
      queue_id: null,
      department_id: 1,
      provider_id: 4,
      location_id: 4,
      jenis_encounter: 'Emergency',
      encounter_date: minutesAgoIso(180),
      onset_date: today,
      reason: 'Sesak napas mendadak dan nyeri dada menjalar ke lengan kiri',
      sensitivity: 'high',
      status: 'open',
      waktu_selesai: null,
      created_at: minutesAgoIso(180),
    },
    {
      id: 5,
      encounter_number: `ENC-${today.replaceAll('-', '')}0645-IGD2`,
      patient_id: 2,
      queue_id: null,
      department_id: 1,
      provider_id: 4,
      location_id: 4,
      jenis_encounter: 'Emergency',
      encounter_date: minutesAgoIso(210),
      onset_date: today,
      reason: 'Nyeri abdomen kanan bawah hebat disertai mual sejak semalam',
      sensitivity: 'normal',
      status: 'open',
      waktu_selesai: null,
      created_at: minutesAgoIso(210),
    },
    {
      id: 6,
      encounter_number: `ENC-${yesterday.replaceAll('-', '')}1400-RWP1`,
      patient_id: 3,
      queue_id: null,
      department_id: 3,
      provider_id: 3,
      location_id: 5,
      jenis_encounter: 'Rawat Inap',
      encounter_date: `${yesterday}T14:00:00.000Z`,
      onset_date: yesterday,
      reason: 'Observasi demam dengue hari ke-3 dengan trombosit 92.000',
      sensitivity: 'normal',
      status: 'open',
      waktu_selesai: null,
      created_at: `${yesterday}T14:00:00.000Z`,
    },
    {
      id: 7,
      encounter_number: `ENC-${yesterday.replaceAll('-', '')}1800-RWP2`,
      patient_id: 1,
      queue_id: null,
      department_id: 1,
      provider_id: 1,
      location_id: 7,
      jenis_encounter: 'Rawat Inap',
      encounter_date: `${yesterday}T18:00:00.000Z`,
      onset_date: yesterday,
      reason: 'Asma bronkial eksaserbasi sedang dalam pemantauan oksigenasi',
      sensitivity: 'normal',
      status: 'open',
      waktu_selesai: null,
      created_at: `${yesterday}T18:00:00.000Z`,
    },
    {
      id: 8,
      encounter_number: `ENC-${twoDaysAgo.replaceAll('-', '')}0900-OK1`,
      patient_id: 5,
      queue_id: null,
      department_id: 1,
      provider_id: 6,
      location_id: 13,
      jenis_encounter: 'Operasi',
      encounter_date: `${twoDaysAgo}T09:00:00.000Z`,
      onset_date: twoDaysAgo,
      reason: 'Debridemen dan penjahitan luka robek lengan kiri',
      sensitivity: 'normal',
      status: 'closed',
      waktu_selesai: `${twoDaysAgo}T10:30:00.000Z`,
      created_at: `${twoDaysAgo}T09:00:00.000Z`,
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
      gcs: 15,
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
      gcs: 15,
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
      gcs: 15,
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
        'Laki-laki 36 tahun mengeluhkan batuk tidak berdahak dan demam ringan (hingga 38,1°C) selama 3 hari. Disertai lemas ringan dan nyeri tenggorokan.',
      objective:
        'Compos mentis. TD 122/78, Nadi 86, Suhu 37,9°C, SpO2 98% udara ruang. Orofaring hiperemis ringan tanpa eksudat.',
      assessment: 'Infeksi saluran pernapasan atas akut (ISPA), kemungkinan besar etiologi virus.',
      plan: 'Hidrasi cukup dan istirahat. Paracetamol bila demam. Cek darah lengkap untuk menyingkirkan leukositosis bakteri.',
      icd10_code: 'J06.9',
      created_at: minutesAgoIso(25),
    },
    {
      id: 2,
      encounter_id: 3,
      provider_id: 1,
      subjective: 'Kontrol hipertensi esensial. Mengeluhkan pusing ringan di pagi hari sesekali.',
      objective: 'TD 148/92, Nadi 78, IMT 28,54. Bunyi jantung S1/S2 reguler, tidak ada edema tungkai.',
      assessment: 'Hipertensi esensial, belum terkontrol optimal.',
      plan: 'Lanjutkan Amlodipine 5 mg 1x1, edukasi diet rendah garam. Kontrol ulang 2 minggu.',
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
      comments: 'Hindari seluruh golongan penisilin beta-laktam.',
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
      patient_id: 2,
      encounter_id: null,
      type: 'allergy',
      title: 'Ibuprofen (OAINS)',
      diagnosis_code: 'Z88.6',
      begdate: '2020-09-03',
      enddate: null,
      severity: 'moderate',
      reaction: 'Nyeri ulu hati dan bronkospasme ringan',
      comments: 'Gunakan paracetamol untuk analgesik tindakan.',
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
  ];

  const igd_triages: IgdTriageRecord[] = [
    {
      id: 1,
      encounter_id: 4,
      patient_id: 4,
      waktu_triase: minutesAgoIso(180),
      kategori: 'merah',
      prioritas: 'P1',
      keluhan_utama: 'Sesak napas mendadak dan nyeri dada menjalar ke lengan kiri',
      tindakan_awal: 'Pemasangan oksigen NRM 10 L/menit, EKG 12-lead, akses IV NaCl 0.9%',
      status_lanjut: 'Ditangani IGD',
      kategori_saran: 'merah',
      perlu_penilaian_manual: false,
      override: false,
      alasan_override: null,
      penentu_klinis: 'Ns. Dewi Lestari',
      dicatat_oleh: 4,
      peringatan_kritis: true,
      vital: {
        tekanan_darah: '88/58',
        bps: 88,
        bpd: 58,
        nadi: 138,
        suhu: 36.5,
        spo2: 88,
        gcs: 14,
      },
    },
    {
      id: 2,
      encounter_id: 5,
      patient_id: 2,
      waktu_triase: minutesAgoIso(210),
      kategori: 'kuning',
      prioritas: 'P2',
      keluhan_utama: 'Nyeri abdomen kanan bawah hebat disertai mual sejak semalam',
      tindakan_awal: 'Observasi abdomen, persiapan laboratorium darah rutin & USG',
      status_lanjut: 'Ditangani IGD',
      kategori_saran: 'kuning',
      perlu_penilaian_manual: false,
      override: false,
      alasan_override: null,
      penentu_klinis: 'Ns. Dewi Lestari',
      dicatat_oleh: 4,
      peringatan_kritis: false,
      vital: {
        tekanan_darah: '125/82',
        bps: 125,
        bpd: 82,
        nadi: 114,
        suhu: 38.0,
        spo2: 96,
        gcs: 15,
      },
    },
  ];

  const bed_statuses: BedStateRecord[] = [
    { id_location: 5, status_bed: 'Terisi', updated_at: `${yesterday}T14:00:00.000Z` },
    { id_location: 6, status_bed: 'Kosong', updated_at: nowIso() },
    { id_location: 7, status_bed: 'Terisi', updated_at: `${yesterday}T18:00:00.000Z` },
    { id_location: 8, status_bed: 'Kosong', updated_at: nowIso() },
    { id_location: 9, status_bed: 'Dibersihkan', updated_at: minutesAgoIso(90) },
    { id_location: 10, status_bed: 'Kosong', updated_at: nowIso() },
    { id_location: 11, status_bed: 'Kosong', updated_at: nowIso() },
    { id_location: 12, status_bed: 'Pemeliharaan', updated_at: minutesAgoIso(300) },
  ];

  const rawat_inaps: InpatientAdmission[] = [
    {
      id: 1,
      encounter_id: 6,
      patient_id: 3,
      location_id: 5,
      tanggal_masuk: `${yesterday}T14:00:00.000Z`,
      tanggal_keluar: null,
      diagnosis_masuk: 'Demam Berdarah Dengue Derajat I (A91)',
      status_rawat_inap: 'Dirawat',
    },
    {
      id: 2,
      encounter_id: 7,
      patient_id: 1,
      location_id: 7,
      tanggal_masuk: `${yesterday}T18:00:00.000Z`,
      tanggal_keluar: null,
      diagnosis_masuk: 'Asma Bronkial Eksaserbasi Sedang (J45.9)',
      status_rawat_inap: 'Rencana Pulang',
    },
    {
      id: 3,
      encounter_id: 8,
      patient_id: 5,
      location_id: 9,
      tanggal_masuk: `${twoDaysAgo}T08:00:00.000Z`,
      tanggal_keluar: `${yesterday}T10:00:00.000Z`,
      diagnosis_masuk: 'Vulnus Laceratum Regio Antebrachii Sinistra',
      status_rawat_inap: 'Selesai / Pulang',
    },
  ];

  const cppt_entries: CpptEntry[] = [
    {
      id: 1,
      inpatient_id: 1,
      encounter_id: 6,
      practitioner_id: 3,
      waktu_catat: minutesAgoIso(180),
      penulis: 'dr. Budi Santoso, Sp.A',
      subjektif: 'Demam mulai turun, nafsu makan membaik, tidak ada mimisan atau gusi berdarah.',
      objektif: 'KU sedang, Nadi 98x/m kuat, Suhu 37.1°C, Trombosit pagi 114.000/µL, Hematokrit 39%.',
      asesmen: 'DBD Hari ke-4 dalam fase perbaikan klinis dan hematologis.',
      perencanaan: 'Lanjutkan cairan rumatan RL 15 tpm mikro, cek darah rutin ulang besok pagi.',
      instruksi: 'Pantau tanda vital per 4 jam dan asupan minum oral.',
    },
    {
      id: 2,
      inpatient_id: 2,
      encounter_id: 7,
      practitioner_id: 1,
      waktu_catat: minutesAgoIso(110),
      penulis: 'dr. Andi Pratama',
      subjektif: 'Sesak napas sudah jauh berkurang, tidur nyenyak semalam tanpa mengi.',
      objektif: 'SpO2 98% udara bebas, RR 18x/m, auskultasi vesikuler kanan-kiri tanpa wheezing.',
      asesmen: 'Asma bronkial teratasi, layak dipersiapkan pulang.',
      perencanaan: 'Edukasi inhaler pengontrol dan kontrol poli 5 hari lagi.',
      instruksi: 'Siapkan resume medis pulang dan resep obat rawat jalan.',
    },
  ];

  const ruang_operasis: SurgerySchedule[] = [
    {
      id: 1,
      encounter_id: 4,
      patient_id: 2,
      location_id: 13,
      dokter_bedah_id: 6,
      dokter_anestesi_id: 1,
      waktu_mulai: `${today}T14:00:00`,
      waktu_selesai: `${today}T16:00:00`,
      jenis_operasi: 'Apendektomi Laparoskopi',
      status_operasi: 'Terjadwal',
      catatan: null,
      surgical_safety_verified: false,
      verified_by: null,
      verified_at: null,
    },
    {
      id: 2,
      encounter_id: 8,
      patient_id: 5,
      location_id: 14,
      dokter_bedah_id: 6,
      dokter_anestesi_id: 1,
      waktu_mulai: `${today}T10:00:00`,
      waktu_selesai: `${today}T12:00:00`,
      jenis_operasi: 'Eksisi Lipoma Punggung',
      status_operasi: 'Berlangsung',
      catatan: null,
      surgical_safety_verified: true,
      verified_by: 6,
      verified_at: minutesAgoIso(60),
    },
    {
      id: 3,
      encounter_id: 8,
      patient_id: 5,
      location_id: 13,
      dokter_bedah_id: 6,
      dokter_anestesi_id: null,
      waktu_mulai: `${twoDaysAgo}T09:00:00`,
      waktu_selesai: `${twoDaysAgo}T10:30:00`,
      jenis_operasi: 'Debridemen & Penjahitan Luka Antebrachii',
      status_operasi: 'Selesai',
      catatan: 'LAPORAN OPERASI: Debridemen steril dan penjahitan primer 8 jahitan tanpa komplikasi.',
      surgical_safety_verified: true,
      verified_by: 6,
      verified_at: `${twoDaysAgo}T08:50:00.000Z`,
    },
  ];

  const audit_logs: AuditLogEntry[] = [
    {
      id: 1,
      id_users_pegawai: 5,
      nama_pengguna: 'Rina Kartika',
      id_pasien: 1,
      id_encounter: null,
      nama_tabel: 'pendaftaran',
      id_record: '1',
      jenis_aktivitas: 'validasi_pendaftaran',
      data_sebelum: { status_pendaftaran: 'menunggu' },
      data_sesudah: { status_pendaftaran: 'terdaftar' },
      waktu_aktivitas: minutesAgoIso(48),
      keterangan: 'Identitas, kunjungan, dan kepesertaan BPJS dicek petugas.',
    },
    {
      id: 2,
      id_users_pegawai: 4,
      nama_pengguna: 'Ns. Dewi Lestari',
      id_pasien: 4,
      id_encounter: 4,
      nama_tabel: 'layanan_igd_triase',
      id_record: '1',
      jenis_aktivitas: 'CREATE',
      data_sebelum: null,
      data_sesudah: { final: 'merah', saran: 'merah', override: false },
      waktu_aktivitas: minutesAgoIso(180),
      keterangan: 'Triase IGD dicatat oleh Ns. Dewi Lestari',
    },
    {
      id: 3,
      id_users_pegawai: 6,
      nama_pengguna: 'dr. Hendra Kusuma, Sp.B',
      id_pasien: 5,
      id_encounter: 8,
      nama_tabel: 'lm_surgical_checklist',
      id_record: '2',
      jenis_aktivitas: 'VALIDATE',
      data_sebelum: { verified: false },
      data_sesudah: { verified: true },
      waktu_aktivitas: minutesAgoIso(60),
      keterangan: 'Surgical Safety Checklist diverifikasi sebelum insisi',
    },
  ];

  return {
    departments,
    locations,
    users,
    patients,
    schedules,
    slots,
    pendaftarans,
    queues,
    riwayat_antrians,
    tasks,
    encounters,
    vital_signs,
    soap_notes,
    patient_issues,
    prescriptions,
    medications,
    medical_services,
    encounter_services,
    igd_triages,
    bed_statuses,
    rawat_inaps,
    cppt_entries,
    ruang_operasis,
    audit_logs,
    counters: {
      departments: departments.length,
      locations: locations.length,
      users: users.length,
      patients: patients.length,
      schedules: schedules.length,
      slots: slots.length,
      pendaftarans: pendaftarans.length,
      queues: queues.length,
      riwayat_antrians: riwayat_antrians.length,
      tasks: tasks.length,
      encounters: encounters.length,
      vital_signs: vital_signs.length,
      soap_notes: soap_notes.length,
      patient_issues: patient_issues.length,
      prescriptions: prescriptions.length,
      medications: medications.length,
      medical_services: medical_services.length,
      encounter_services: encounter_services.length,
      igd_triages: igd_triages.length,
      rawat_inaps: rawat_inaps.length,
      cppt_entries: cppt_entries.length,
      ruang_operasis: ruang_operasis.length,
      audit_logs: audit_logs.length,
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
      const parsed = JSON.parse(raw) as Partial<ClinicDatabase>;
      // Ensure unified schema fields exist; otherwise hydrate from seed defaults
      const seed = buildSeedDatabase();
      cachedDb = {
        ...seed,
        ...parsed,
        counters: { ...seed.counters, ...(parsed.counters ?? {}) },
      };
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

export function nextId(db: ClinicDatabase, table: string): number {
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
