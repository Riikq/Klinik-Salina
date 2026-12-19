export type StaffRole = 'admin' | 'doctor' | 'nurse' | 'receptionist';

export type Gender = 'male' | 'female' | 'other';

export type QueuePriority = 'normal' | 'urgent';

export type QueueStatus =
  | 'waiting'
  | 'called'
  | 'in_consultation'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type EncounterStatus = 'open' | 'closed';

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

export interface Department {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
}

export interface StaffUser {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
  specialization: string | null;
  license_number: string | null;
  department_id: number | null;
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

export interface QueueEntry {
  id: number;
  patient_id: number;
  department_id: number;
  doctor_id: number | null;
  queue_date: string;
  queue_number: number;
  queue_code: string;
  priority: QueuePriority;
  status: QueueStatus;
  visit_reason: string | null;
  called_at: string | null;
  completed_at: string | null;
  created_at: string;
  patient?: Pick<Patient, 'id' | 'mrn' | 'first_name' | 'last_name' | 'dob' | 'gender' | 'blood_type'>;
  department?: Department;
  doctor?: Pick<StaffUser, 'id' | 'name' | 'specialization'> | null;
  encounter_id?: number | null;
}

export interface Encounter {
  id: number;
  encounter_number: string;
  patient_id: number;
  queue_id: number | null;
  department_id: number;
  provider_id: number;
  encounter_date: string;
  onset_date: string | null;
  reason: string | null;
  sensitivity: EncounterSensitivity;
  status: EncounterStatus;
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
  | 'patients'
  | 'patient-chart'
  | 'encounter'
  | 'services'
  | 'api';
