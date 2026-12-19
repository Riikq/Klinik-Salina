import type express from 'express';
import {
  getTodayIsoDate,
  nextId,
  timestamp,
  type ClinicDatabase,
} from './db';
import {
  calculateAlos,
  calculateBor,
  maskBpjs,
  maskNik,
  maskPhone,
} from '../src/lib/clinicRules';
import type {
  BedInfo,
  Encounter,
  QueueEntry,
  StaffUser,
} from '../src/types/clinic';

export function getActorUser(db: ClinicDatabase, req: express.Request): StaffUser {
  const headerId = Number(req.header('x-staff-id'));
  const bodyId = Number((req.body as Record<string, unknown> | undefined)?.actor_id);
  const targetId = Number.isFinite(headerId) && headerId > 0 ? headerId : bodyId;
  if (Number.isFinite(targetId) && targetId > 0) {
    const found = db.users.find((u) => u.id === targetId);
    if (found) return found;
  }
  return db.users[0];
}

export function hasModuleAccess(user: StaffUser, modul: string): boolean {
  if (user.role === 'manager' || user.jabatan.toLowerCase().includes('manager')) {
    return true;
  }
  return user.permissions.includes(modul as never);
}

export function recordAudit(
  db: ClinicDatabase,
  params: {
    user?: StaffUser | null;
    patientId?: number | null;
    encounterId?: number | null;
    table: string;
    recordId?: string | number | null;
    activity: string;
    before?: unknown;
    after?: unknown;
    note?: string;
  },
): void {
  db.audit_logs.unshift({
    id: nextId(db, 'audit_logs'),
    id_users_pegawai: params.user?.id ?? null,
    nama_pengguna: params.user?.name ?? 'Sistem',
    id_pasien: params.patientId ?? null,
    id_encounter: params.encounterId ?? null,
    nama_tabel: params.table,
    id_record: params.recordId !== undefined && params.recordId !== null ? String(params.recordId) : null,
    jenis_aktivitas: params.activity.slice(0, 50),
    data_sebelum: params.before ?? null,
    data_sesudah: params.after ?? null,
    waktu_aktivitas: timestamp(),
    keterangan: params.note ?? '',
  });
  if (db.audit_logs.length > 300) {
    db.audit_logs = db.audit_logs.slice(0, 300);
  }
}

export function enrichQueue(db: ClinicDatabase, entry: QueueEntry): QueueEntry {
  const patient = db.patients.find((p) => p.id === entry.patient_id);
  const department = db.departments.find((d) => d.id === entry.department_id);
  const doctor = entry.doctor_id ? db.users.find((u) => u.id === entry.doctor_id) : null;
  const linkedEncounter = db.encounters.find((e) => e.queue_id === entry.id);
  const pendaftaran = entry.pendaftaran_id
    ? db.pendaftarans.find((p) => p.id === entry.pendaftaran_id) ?? null
    : null;
  const slot = entry.slot_id
    ? db.slots.find((s) => s.id === entry.slot_id) ?? null
    : null;
  const schedule = entry.schedule_id
    ? db.schedules.find((s) => s.id === entry.schedule_id) ?? null
    : null;
  const location = schedule
    ? db.locations.find((l) => l.id === schedule.location_id) ?? null
    : null;
  const history = db.riwayat_antrians
    .filter((h) => h.queue_id === entry.id)
    .sort((a, b) => a.waktu_perubahan.localeCompare(b.waktu_perubahan));

  return {
    ...entry,
    patient: patient
      ? {
          id: patient.id,
          mrn: patient.mrn,
          first_name: patient.first_name,
          last_name: patient.last_name,
          dob: patient.dob,
          gender: patient.gender,
          blood_type: patient.blood_type,
          insurance_provider: patient.insurance_provider,
          insurance_number: patient.insurance_number,
          national_id: patient.national_id,
        }
      : undefined,
    department,
    doctor: doctor
      ? { id: doctor.id, name: doctor.name, specialization: doctor.specialization }
      : null,
    encounter_id: linkedEncounter?.id ?? null,
    pendaftaran,
    jam_kunjungan: slot
      ? {
          mulai: slot.waktu_mulai.slice(11, 16),
          selesai: slot.waktu_selesai.slice(11, 16),
        }
      : null,
    lokasi: location?.nama_lokasi ?? null,
    history,
  };
}

export function enrichEncounter(db: ClinicDatabase, encounter: Encounter): Encounter {
  const patient = db.patients.find((p) => p.id === encounter.patient_id);
  const department = db.departments.find((d) => d.id === encounter.department_id);
  const provider = db.users.find((u) => u.id === encounter.provider_id);

  const vital_signs = db.vital_signs
    .filter((v) => v.encounter_id === encounter.id)
    .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at))
    .map((v) => {
      const rec = db.users.find((u) => u.id === v.recorded_by);
      return { ...v, recorder: rec ? { id: rec.id, name: rec.name } : undefined };
    });

  const soap_notes = db.soap_notes
    .filter((s) => s.encounter_id === encounter.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((s) => {
      const doc = db.users.find((u) => u.id === s.provider_id);
      return { ...s, provider: doc ? { id: doc.id, name: doc.name } : undefined };
    });

  const issues = db.patient_issues
    .filter((i) => i.encounter_id === encounter.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const prescriptions = db.prescriptions
    .filter((rx) => rx.encounter_id === encounter.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((rx) => {
      const doc = db.users.find((u) => u.id === rx.provider_id);
      return { ...rx, provider: doc ? { id: doc.id, name: doc.name } : undefined };
    });

  const encounter_services = db.encounter_services
    .filter((es) => es.encounter_id === encounter.id)
    .map((es) => {
      const svc = db.medical_services.find((m) => m.id === es.medical_service_id);
      const doc = es.provider_id ? db.users.find((u) => u.id === es.provider_id) : undefined;
      return {
        ...es,
        service: svc,
        provider: doc ? { id: doc.id, name: doc.name } : undefined,
      };
    });

  return {
    ...encounter,
    patient: patient
      ? {
          ...patient,
          issues: db.patient_issues.filter(
            (i) => i.patient_id === patient.id && i.is_active,
          ),
        }
      : undefined,
    department,
    provider: provider
      ? { id: provider.id, name: provider.name, specialization: provider.specialization }
      : undefined,
    vital_signs,
    soap_notes,
    issues,
    prescriptions,
    encounter_services,
  };
}

export function buildBedList(db: ClinicDatabase): {
  beds: BedInfo[];
  bor: number;
  alos: number;
} {
  const bedLocations = db.locations
    .filter((l) => l.jenis_lokasi === 'Bed' && l.status === 'active')
    .sort((a, b) => a.nama_lokasi.localeCompare(b.nama_lokasi));

  const beds: BedInfo[] = bedLocations.map((loc) => {
    const activeAdmission = db.rawat_inaps.find(
      (r) => r.location_id === loc.id && r.tanggal_keluar === null,
    );
    const state = db.bed_statuses.find((b) => b.id_location === loc.id);
    const status = activeAdmission
      ? 'Terisi'
      : state?.status_bed === 'Terisi'
        ? 'Kosong'
        : state?.status_bed ?? 'Kosong';

    const patient = activeAdmission
      ? db.patients.find((p) => p.id === activeAdmission.patient_id)
      : undefined;

    return {
      id_location: loc.id,
      nama: loc.nama_lokasi,
      status,
      updated_at: state?.updated_at ?? null,
      pasien: activeAdmission && patient
        ? {
            id_ranap: activeAdmission.id,
            id_pasien: patient.id,
            nama: `${patient.first_name} ${patient.last_name}`.trim(),
            rm: patient.mrn,
            masuk: activeAdmission.tanggal_masuk,
            diagnosis_masuk: activeAdmission.diagnosis_masuk,
            status_rawat_inap: activeAdmission.status_rawat_inap,
          }
        : null,
    };
  });

  return {
    beds,
    bor: calculateBor(beds.map((b) => b.status)),
    alos: calculateAlos(db.rawat_inaps),
  };
}

export function formatPatientSafeProfile(db: ClinicDatabase, patientId: number) {
  const p = db.patients.find((item) => item.id === patientId);
  if (!p) return null;
  const fullName = `${p.first_name} ${p.last_name}`.trim();
  const hasBpjs = (p.insurance_provider ?? '').toLowerCase().includes('bpjs') && Boolean(p.insurance_number);
  return {
    id_pasien: p.id,
    nomor_rekam_medis: p.mrn,
    nama_lengkap: fullName,
    jenis_kelamin: p.gender === 'female' ? 'perempuan' : 'laki-laki',
    tanggal_lahir: p.dob,
    nik_samar: maskNik(p.national_id),
    bpjs_samar: hasBpjs ? maskBpjs(p.insurance_number) : null,
    punya_bpjs: hasBpjs,
    nomor_telepon: p.phone,
    nomor_telepon_samar: maskPhone(p.phone),
    email: p.email,
    alamat: p.address,
    golongan_darah: p.blood_type,
  };
}

export function generateNextMrn(db: ClinicDatabase): string {
  const nextNum = db.patients.length + 1;
  let candidate = `RM-${String(nextNum).padStart(6, '0')}`;
  let idx = nextNum;
  while (db.patients.some((p) => p.mrn === candidate)) {
    idx += 1;
    candidate = `RM-${String(idx).padStart(6, '0')}`;
  }
  return candidate;
}

export function createNextRegistrationCode(db: ClinicDatabase, tanggal: string): string {
  const [y, m, d] = tanggal.split('-');
  const prefix = `SLN-${d}${m}${y.slice(-2)}-`;
  const count = db.pendaftarans.filter((p) => p.tanggal_kunjungan === tanggal).length + 1;
  return `${prefix}${String(count).padStart(3, '0')}`;
}

export function ensureTodayHasFutureSlots(db: ClinicDatabase): void {
  const today = getTodayIsoDate();
  const hasToday = db.schedules.some((s) => s.tanggal === today);
  if (hasToday) return;
  // Should only trigger if server crossed midnight while running
  const baseSchedId = db.schedules.reduce((m, s) => Math.max(m, s.id), 0);
  const baseSlotId = db.slots.reduce((m, s) => Math.max(m, s.id), 0);
  db.schedules.push({
    id: baseSchedId + 1,
    department_id: 1,
    doctor_id: 1,
    location_id: 1,
    tanggal: today,
    waktu_mulai: '08:00',
    waktu_selesai: '23:00',
    status: 'active',
  });
  db.slots.push({
    id: baseSlotId + 1,
    schedule_id: baseSchedId + 1,
    waktu_mulai: `${today}T20:00:00`,
    waktu_selesai: `${today}T20:30:00`,
    status: 'free',
  });
}
