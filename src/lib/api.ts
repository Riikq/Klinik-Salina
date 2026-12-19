import type {
  AuditLogEntry,
  BedInfo,
  BedStatus,
  ClinicAiReviewResult,
  ClinicLocation,
  CpptEntry,
  Department,
  Encounter,
  EncounterService,
  FeeSheetSummary,
  Icd10Suggestion,
  IgdDisposition,
  IgdTriageRecord,
  InpatientAdmission,
  MedicalService,
  MedicationCatalogItem,
  ModulePermissionKey,
  Patient,
  PatientChangeTask,
  PatientChart,
  PatientIssue,
  Prescription,
  QueueEntry,
  QueuePriority,
  QueueStatus,
  ServiceCategory,
  SoapNote,
  StaffUser,
  SurgerySchedule,
  SurgeryStatus,
  TriageCategory,
  TriageSuggestion,
  VitalSign,
} from '../types/clinic';

let activeStaffId = 1;

export function setActiveStaffId(id: number): void {
  activeStaffId = id;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      'x-staff-id': String(activeStaffId),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      (payload && typeof payload.message === 'string' && payload.message) ||
      `Permintaan gagal (${response.status})`;
    throw new Error(message);
  }
  return payload as T;
}

export const clinicApi = {
  getMeta: () =>
    request<{
      departments: Department[];
      locations: ClinicLocation[];
      medications: MedicationCatalogItem[];
      staff: StaffUser[];
      today: string;
    }>('/api/meta'),

  listPatients: (search?: string) => {
    const params = new URLSearchParams();
    if (search?.trim()) params.set('search', search.trim());
    const qs = params.toString();
    return request<{ data: Patient[]; total: number }>(`/api/patients${qs ? `?${qs}` : ''}`);
  },

  createPatient: (body: {
    national_id?: string | null;
    first_name: string;
    last_name: string;
    dob: string;
    gender: 'male' | 'female' | 'other';
    blood_type?: string | null;
    phone: string;
    email?: string | null;
    address?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
    insurance_provider?: string | null;
    insurance_number?: string | null;
  }) =>
    request<{ message: string; data: Patient }>('/api/patients', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getPatientChart: (patientId: number) =>
    request<{ data: PatientChart }>(`/api/patients/${patientId}/chart`),

  addPatientIssue: (
    patientId: number,
    body: {
      encounter_id?: number | null;
      type: 'medical_problem' | 'allergy' | 'medication' | 'surgery';
      title: string;
      diagnosis_code?: string | null;
      begdate?: string | null;
      severity?: 'mild' | 'moderate' | 'severe' | null;
      reaction?: string | null;
      comments?: string | null;
    },
  ) =>
    request<{ message: string; data: PatientIssue }>(`/api/patients/${patientId}/issues`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateIssue: (
    issueId: number,
    body: { is_active?: boolean; comments?: string | null; enddate?: string | null },
  ) =>
    request<{ message: string; data: PatientIssue }>(`/api/issues/${issueId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  listQueues: (params?: { date?: string; department_id?: number; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.department_id) qs.set('department_id', String(params.department_id));
    if (params?.status) qs.set('status', params.status);
    const str = qs.toString();
    return request<{ data: QueueEntry[] }>(`/api/queues${str ? `?${str}` : ''}`);
  },

  enqueuePatient: (body: {
    patient_id: number;
    department_id: number;
    doctor_id?: number | null;
    priority: QueuePriority;
    visit_reason?: string | null;
  }) =>
    request<{ message: string; data: QueueEntry }>('/api/queues', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  callNextQueue: (departmentId: number) =>
    request<{ message: string; data: QueueEntry }>('/api/queues/call-next', {
      method: 'POST',
      body: JSON.stringify({ department_id: departmentId }),
    }),

  updateQueueStatus: (queueId: number, status: QueueStatus) =>
    request<{ message: string; data: QueueEntry }>(`/api/queues/${queueId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // ---------- Tree 2: Pendaftaran Online, Validasi Check-In, Jadwal/Slot & Portal Pasien ----------
  getOnlineLayanan: () =>
    request<{
      data: Array<{
        id: number;
        nama: string;
        kode_antrian: string;
        deskripsi: string;
        jam_hari_ini: { mulai: string; selesai: string } | null;
      }>;
    }>('/api/layanan'),

  getOnlineTanggal: (layananId: number, hari = 7) =>
    request<{
      data: Array<{
        tanggal: string;
        hari: string;
        label: string;
        tersedia: boolean;
      }>;
    }>(`/api/layanan/${layananId}/tanggal?hari=${hari}`),

  getOnlineDokter: (layananId: number, tanggal: string) =>
    request<{
      data: Array<{
        id_jadwal: number;
        dokter: { id: number; nama: string; spesialisasi: string };
        lokasi: string;
        tanggal: string;
        jam_praktik: { mulai: string; selesai: string };
        jumlah_slot_tersedia: number;
        tersedia: boolean;
      }>;
    }>(`/api/layanan/${layananId}/dokter?tanggal=${encodeURIComponent(tanggal)}`),

  getJadwalSlots: (jadwalId: number) =>
    request<{
      data: Array<{
        id_slot: number;
        mulai: string;
        selesai: string;
        sisa_kuota: number;
        bisa_dipilih: boolean;
        status: 'free' | 'busy' | 'busy-unavailable';
        pendaftar: string[];
        keterangan: string;
      }>;
    }>(`/api/jadwal/${jadwalId}/slot`),

  getJadwalHarian: (tanggal?: string) => {
    const qs = tanggal ? `?tanggal=${encodeURIComponent(tanggal)}` : '';
    return request<{
      data: {
        tanggal: string;
        jadwal: Array<{
          id_jadwal: number;
          dokter: string;
          id_layanan: number;
          layanan: string;
          kode_antrian: string;
          lokasi: string;
          jam_praktik: { mulai: string; selesai: string };
          status: string;
          jumlah_slot: number;
          kuota_total: number;
          kuota_terpakai: number;
        }>;
      };
    }>(`/api/jadwal${qs}`);
  },

  verifyExistingPatient: (nomor_rekam_medis: string, tanggal_lahir: string) =>
    request<{
      data: {
        id_pasien: number;
        nomor_rekam_medis: string;
        nama_lengkap: string;
        jenis_kelamin: string;
        tanggal_lahir: string;
        nik_samar: string | null;
        bpjs_samar: string | null;
        punya_bpjs: boolean;
        nomor_telepon_samar: string | null;
        alamat: string | null;
      };
    }>('/api/pendaftaran/verifikasi-pasien', {
      method: 'POST',
      body: JSON.stringify({ nomor_rekam_medis, tanggal_lahir }),
    }),

  submitOnlineRegistration: (body: {
    id_slot: number;
    jenis_pendaftaran: 'pasien_baru' | 'pasien_lama';
    persetujuan: boolean;
    keluhan?: string;
    pasien: Record<string, unknown>;
  }) =>
    request<{ message: string; data: QueueEntry }>('/api/pendaftaran', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  searchRegistrations: (q?: string, tanggal?: string) => {
    const qs = new URLSearchParams();
    if (q?.trim()) qs.set('q', q.trim());
    if (tanggal?.trim()) qs.set('tanggal', tanggal.trim());
    const str = qs.toString();
    return request<{ data: QueueEntry[]; jumlah: number }>(`/api/pendaftaran/cari${str ? `?${str}` : ''}`);
  },

  validateRegistrationCheckIn: (
    pendaftaranId: number,
    body: { identitas_sesuai: boolean; kunjungan_sesuai: boolean; bpjs_aktif?: boolean },
  ) =>
    request<{ message: string; data: QueueEntry }>(`/api/pendaftaran/${pendaftaranId}/validasi`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  callQueueTicket: (queueId: number) =>
    request<{ message: string; data: QueueEntry }>(`/api/antrian/${queueId}/panggil`, {
      method: 'POST',
    }),

  skipQueueTicket: (queueId: number) =>
    request<{ message: string; data: QueueEntry }>(`/api/antrian/${queueId}/lewati`, {
      method: 'POST',
    }),

  cancelQueueTicket: (queueId: number, alasan?: string) =>
    request<{ message: string; data: QueueEntry }>(`/api/antrian/${queueId}/batal`, {
      method: 'POST',
      body: JSON.stringify({ alasan }),
    }),

  portalLogin: (identitas: string, tanggal_lahir: string) =>
    request<{
      data: {
        pasien: {
          id_pasien: number;
          nomor_rekam_medis: string;
          nama_lengkap: string;
          jenis_kelamin: string;
          tanggal_lahir: string;
          nik_samar: string | null;
          bpjs_samar: string | null;
          punya_bpjs: boolean;
          nomor_telepon_samar: string | null;
          alamat: string | null;
        };
        aktif: QueueEntry | null;
        posisi: {
          urutan: string[];
          sedang_dipanggil: string[];
          sedang_diperiksa: string[];
          sebelum_anda: number;
        } | null;
        kunjungan: QueueEntry[];
        ringkasan: { total: number; selesai: number; dibatalkan: number };
      };
    }>('/api/portal/login', {
      method: 'POST',
      body: JSON.stringify({ identitas, tanggal_lahir }),
    }),

  listDataChangeTasks: () =>
    request<{ data: PatientChangeTask[] }>('/api/perubahan-data'),

  submitDataChangeTask: (patient_id: number, pesan: string) =>
    request<{ message: string; data: PatientChangeTask }>('/api/portal/perubahan-data', {
      method: 'POST',
      body: JSON.stringify({ patient_id, pesan }),
    }),

  completeDataChangeTask: (taskId: number) =>
    request<{ message: string; data: PatientChangeTask }>(`/api/perubahan-data/${taskId}/selesai`, {
      method: 'POST',
    }),

  // ---------- Tree 1: Encounters & OpenEMR Charting ----------
  createEncounter: (body: {
    patient_id: number;
    queue_id?: number | null;
    department_id: number;
    provider_id: number;
    onset_date?: string | null;
    reason?: string | null;
    sensitivity?: 'normal' | 'high';
  }) =>
    request<{ message: string; data: Encounter }>('/api/encounters', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getEncounter: (encounterId: number) =>
    request<{ data: Encounter }>(`/api/encounters/${encounterId}`),

  closeEncounter: (encounterId: number) =>
    request<{ message: string; data: Encounter }>(`/api/encounters/${encounterId}/close`, {
      method: 'POST',
    }),

  addVitals: (
    encounterId: number,
    body: {
      recorded_by: number;
      bps?: number | null;
      bpd?: number | null;
      pulse?: number | null;
      respiration?: number | null;
      temperature?: number | null;
      temp_method?: string | null;
      oxygen_saturation?: number | null;
      weight_kg?: number | null;
      height_cm?: number | null;
      notes?: string | null;
    },
  ) =>
    request<{ message: string; data: VitalSign }>(`/api/encounters/${encounterId}/vitals`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  addSoapNote: (
    encounterId: number,
    body: {
      provider_id: number;
      subjective?: string | null;
      objective?: string | null;
      assessment?: string | null;
      plan?: string | null;
      icd10_code?: string | null;
    },
  ) =>
    request<{ message: string; data: SoapNote }>(`/api/encounters/${encounterId}/soap`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  addPrescription: (
    encounterId: number,
    body: {
      provider_id: number;
      drug_name: string;
      dosage: string;
      form?: string | null;
      route?: string | null;
      frequency: string;
      quantity: number;
      refills?: number;
      instructions?: string | null;
      start_date?: string;
    },
  ) =>
    request<{ message: string; data: Prescription }>(
      `/api/encounters/${encounterId}/prescriptions`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),

  listServices: (params?: { category?: ServiceCategory; active_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.active_only === false) qs.set('active_only', 'false');
    const str = qs.toString();
    return request<{ data: MedicalService[] }>(`/api/medical-services${str ? `?${str}` : ''}`);
  },

  createService: (body: {
    code: string;
    name: string;
    category: ServiceCategory;
    description?: string | null;
    price: number;
    is_active?: boolean;
  }) =>
    request<{ message: string; data: MedicalService }>('/api/medical-services', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateService: (
    id: number,
    body: Partial<{
      code: string;
      name: string;
      category: ServiceCategory;
      description: string | null;
      price: number;
      is_active: boolean;
    }>,
  ) =>
    request<{ message: string; data: MedicalService }>(`/api/medical-services/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  getEncounterServices: (encounterId: number) =>
    request<{ data: EncounterService[]; summary: FeeSheetSummary }>(
      `/api/encounters/${encounterId}/services`,
    ),

  addEncounterService: (
    encounterId: number,
    body: {
      medical_service_id: number;
      provider_id?: number | null;
      quantity: number;
      discount: number;
      clinical_notes?: string | null;
    },
  ) =>
    request<{ message: string; data: EncounterService }>(
      `/api/encounters/${encounterId}/services`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),

  markEncounterServicesPaid: (encounterId: number) =>
    request<{ message: string }>(`/api/encounters/${encounterId}/services/mark-paid`, {
      method: 'POST',
    }),

  deleteEncounterService: (id: number) =>
    request<{ message: string }>(`/api/encounter-services/${id}`, {
      method: 'DELETE',
    }),

  // ---------- Tree 3: IGD, Rawat Jalan, Rawat Inap & Bed, Ruang Operasi, Hak Akses & Audit ----------
  getDashboardSummary: () =>
    request<{
      data: {
        igd_aktif: number;
        igd_merah: number;
        antrian_aktif: number;
        antrian_selesai: number;
        bor: number;
        alos: number;
        bed: Record<BedStatus, number>;
        total_bed: number;
        operasi_hari_ini: number;
        operasi_berlangsung: number;
      };
    }>('/api/dashboard'),

  getReferensi: () =>
    request<{
      data: {
        locations: ClinicLocation[];
        medications: MedicationCatalogItem[];
        practitioners: StaffUser[];
      };
    }>('/api/referensi'),

  getIgdTriageSuggestion: (body: {
    tekanan_darah: string;
    frekuensi_nadi: number;
    spo2?: number | null;
    skor_gcs?: number | null;
  }) =>
    request<{
      data: {
        kategori_saran: TriageCategory | null;
        label: string | null;
        perlu_penilaian_manual: boolean;
        peringatan_kritis: boolean;
      };
    }>('/api/igd/saran-triase', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listIgdCases: (statusLanjut?: string) => {
    const qs = statusLanjut ? `?status_lanjut=${encodeURIComponent(statusLanjut)}` : '';
    return request<{ data: IgdTriageRecord[] }>(`/api/igd${qs}`);
  },

  createIgdCase: (body: {
    id_pasien: number;
    keluhan_utama: string;
    penentu_klinis: string;
    tindakan_awal?: string;
    tekanan_darah: string;
    frekuensi_nadi: number;
    suhu_tubuh?: number | null;
    spo2?: number | null;
    skor_gcs?: number | null;
    kategori_triase?: TriageCategory | null;
    alasan_override?: string | null;
  }) =>
    request<{ message: string; data: IgdTriageRecord }>('/api/igd', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateIgdDisposition: (id: number, status_lanjut: IgdDisposition) =>
    request<{ message: string; data: IgdTriageRecord }>(`/api/igd/${id}/disposisi`, {
      method: 'PATCH',
      body: JSON.stringify({ status_lanjut }),
    }),

  completeRawatJalan: (
    queueId: number,
    body: {
      anamnesis_keluhan: string;
      diagnosis_kode: string;
      diagnosis_nama: string;
      tindakan_medis?: string | null;
      tarif: number;
      tekanan_darah?: string | null;
      frekuensi_nadi?: number | null;
      suhu_tubuh?: number | null;
      spo2?: number | null;
      resep?: Array<{
        id_medication: number;
        dosis: string;
        frekuensi: string;
        jumlah: number;
      }>;
    },
  ) =>
    request<{ message: string; data: QueueEntry }>(`/api/rawat-jalan/${queueId}/selesai`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listKamarBed: (status?: BedStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return request<{ data: { bor: number; alos: number; bed: BedInfo[] } }>(`/api/kamar-bed${qs}`);
  },

  updateBedStatus: (locationId: number, status_bed: BedStatus) =>
    request<{ message: string }>(`/api/kamar-bed/${locationId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status_bed }),
    }),

  listInpatientAdmissions: (aktifOnly = false) =>
    request<{ data: InpatientAdmission[] }>(`/api/rawat-inap${aktifOnly ? '?aktif=1' : ''}`),

  admitInpatient: (body: { id_location: number; id_pasien: number; diagnosis_masuk: string }) =>
    request<{ message: string; data: InpatientAdmission }>('/api/rawat-inap/admisi', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  planInpatientDischarge: (id: number) =>
    request<{ message: string; data: InpatientAdmission }>(`/api/rawat-inap/${id}/rencana-pulang`, {
      method: 'PATCH',
    }),

  dischargeInpatient: (id: number, konfirmasi: boolean) =>
    request<{ message: string; data: InpatientAdmission }>(`/api/rawat-inap/${id}/pulang`, {
      method: 'PATCH',
      body: JSON.stringify({ konfirmasi }),
    }),

  transferInpatientBed: (id: number, id_location_tujuan: number) =>
    request<{ message: string; data: InpatientAdmission }>(`/api/rawat-inap/${id}/mutasi`, {
      method: 'PATCH',
      body: JSON.stringify({ id_location_tujuan }),
    }),

  addCpptEntry: (
    inpatientId: number,
    body: {
      subjektif: string;
      objektif: string;
      asesmen: string;
      perencanaan: string;
      instruksi?: string | null;
    },
  ) =>
    request<{ message: string; data: CpptEntry }>(`/api/rawat-inap/${inpatientId}/cppt`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listSurgeries: (status?: SurgeryStatus) => {
    const qs = status ? `?status_operasi=${encodeURIComponent(status)}` : '';
    return request<{ data: SurgerySchedule[] }>(`/api/ruang-operasi${qs}`);
  },

  scheduleSurgery: (body: {
    id_pasien: number;
    id_location: number;
    dokter_bedah: number;
    dokter_anestesi?: number | null;
    waktu_mulai: string;
    waktu_selesai: string;
    jenis_operasi: string;
  }) =>
    request<{ message: string; data: SurgerySchedule }>('/api/ruang-operasi', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  verifySurgeryChecklist: (id: number, verified: boolean) =>
    request<{ message: string; data: SurgerySchedule }>(`/api/ruang-operasi/${id}/checklist`, {
      method: 'PATCH',
      body: JSON.stringify({ verified }),
    }),

  updateSurgeryStatus: (
    id: number,
    body: { status_operasi: SurgeryStatus; laporan_operasi?: string; alasan?: string },
  ) =>
    request<{ message: string; data: SurgerySchedule }>(`/api/ruang-operasi/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  listHakAkses: () =>
    request<{
      data: {
        pegawai: Array<StaffUser & { manager: boolean }>;
        permissions_catalog: Array<{ key: ModulePermissionKey; label: string; group: string }>;
      };
    }>('/api/hak-akses'),

  updateHakAkses: (userId: number, permissions: ModulePermissionKey[]) =>
    request<{ message: string; data: StaffUser }>(`/api/hak-akses/${userId}`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    }),

  listAuditLogs: (aktivitas?: string, limit = 80) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (aktivitas) qs.set('aktivitas', aktivitas);
    return request<{ data: AuditLogEntry[] }>(`/api/audit-log?${qs.toString()}`);
  },

  // Gemini clinical intelligence routes (free-tier compatible gemini-helium + gemini-3.5-flash-lite)
  aiClinicalReview: (encounterId: number, question?: string) =>
    request<ClinicAiReviewResult>('/api/ai/clinical-review', {
      method: 'POST',
      body: JSON.stringify({ encounter_id: encounterId, question }),
    }),

  aiChartSummary: (patientId: number) =>
    request<ClinicAiReviewResult>('/api/ai/chart-summary', {
      method: 'POST',
      body: JSON.stringify({ patient_id: patientId }),
    }),

  aiSuggestIcd10: (clinicalText: string) =>
    request<{ suggestions: Icd10Suggestion[]; model: string }>('/api/ai/suggest-icd10', {
      method: 'POST',
      body: JSON.stringify({ clinical_text: clinicalText }),
    }),

  aiSuggestTriage: (visitReason: string) =>
    request<{ suggestion: TriageSuggestion; model: string }>('/api/ai/suggest-triage', {
      method: 'POST',
      body: JSON.stringify({ visit_reason: visitReason }),
    }),

  listLaravelFiles: () =>
    request<{
      files: Array<{ path: string; category: string; content: string }>;
    }>('/api/laravel-files'),

  rawApiRequest: async (method: string, path: string, body?: string) => {
    const start = performance.now();
    const response = await fetch(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-staff-id': String(activeStaffId),
      },
      body: method !== 'GET' && method !== 'DELETE' && body ? body : undefined,
    });
    const elapsedMs = Math.round(performance.now() - start);
    const text = await response.text();
    let formatted = text;
    try {
      formatted = JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      // Keep raw text
    }
    return {
      status: response.status,
      ok: response.ok,
      elapsedMs,
      body: formatted,
    };
  },
};
