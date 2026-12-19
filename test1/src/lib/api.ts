import type {
  ClinicAiReviewResult,
  Department,
  Encounter,
  EncounterService,
  FeeSheetSummary,
  Icd10Suggestion,
  MedicalService,
  Patient,
  PatientChart,
  PatientIssue,
  Prescription,
  QueueEntry,
  QueuePriority,
  QueueStatus,
  ServiceCategory,
  SoapNote,
  StaffUser,
  TriageSuggestion,
  VitalSign,
} from '../types/clinic';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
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
      headers: { 'Content-Type': 'application/json' },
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
