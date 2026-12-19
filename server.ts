import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  getDb,
  getTodayIsoDate,
  nextId,
  randomCode,
  saveDb,
  timestamp,
} from './server/db';
import {
  createNextRegistrationCode,
  enrichEncounter,
  enrichQueue,
  getActorUser,
  recordAudit,
} from './server/helpers';
import { salinaQueueRouter } from './server/routesQueueSalina';
import { medicalServicesRouter } from './server/routesMedicalServices';
import {
  runClinicalReasoning,
  suggestIcd10Codes,
  suggestQueueTriage,
} from './server/gemini';
import {
  calculateBmi,
  calculateFeeSheetSummary,
  calculateLineTotal,
  formatMrn,
  formatQueueCode,
  sortQueueEntries,
} from './src/lib/clinicMath';
import type {
  Encounter,
  Gender,
  IssueSeverity,
  IssueType,
  QueueEntry,
  QueuePriority,
  QueueStatus,
  ServiceCategory,
} from './src/types/clinic';

const app = express();
app.use(express.json({ limit: '1mb' }));

// ---------- Metadata ----------
app.get('/api/meta', (_req, res) => {
  const db = getDb();
  res.json({
    departments: db.departments,
    locations: db.locations,
    medications: db.medications,
    staff: db.users,
    today: getTodayIsoDate(),
  });
});

// ---------- 1. Patient Registration ----------
app.get('/api/patients', (req, res) => {
  const db = getDb();
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  let list = [...db.patients].sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (search) {
    list = list.filter((p) => {
      const fullName = `${p.first_name} ${p.last_name}`.toLowerCase();
      return (
        p.mrn.toLowerCase().includes(search) ||
        fullName.includes(search) ||
        p.phone.toLowerCase().includes(search) ||
        (p.national_id ?? '').toLowerCase().includes(search)
      );
    });
  }
  res.json({ data: list, total: list.length });
});

app.post('/api/patients', (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const firstName = String(body.first_name ?? '').trim();
  const lastName = String(body.last_name ?? '').trim();
  const dob = String(body.dob ?? '').trim();
  const gender = String(body.gender ?? '') as Gender;
  const phone = String(body.phone ?? '').trim();

  if (!firstName || !lastName || !dob || !phone) {
    res.status(422).json({
      message: 'Nama depan, nama belakang, tanggal lahir, dan nomor telepon wajib diisi.',
    });
    return;
  }
  if (!['male', 'female', 'other'].includes(gender)) {
    res.status(422).json({ message: 'Jenis kelamin harus male, female, atau other.' });
    return;
  }
  if (dob > getTodayIsoDate()) {
    res.status(422).json({ message: 'Tanggal lahir tidak boleh di masa depan.' });
    return;
  }

  const now = timestamp();
  const patient = {
    id: nextId(db, 'patients'),
    mrn: formatMrn(getTodayIsoDate(), randomCode(4)),
    national_id: body.national_id ? String(body.national_id).trim() : null,
    first_name: firstName,
    last_name: lastName,
    dob,
    gender,
    blood_type: body.blood_type ? String(body.blood_type).trim() : null,
    phone,
    email: body.email ? String(body.email).trim() : null,
    address: body.address ? String(body.address).trim() : null,
    emergency_contact_name: body.emergency_contact_name
      ? String(body.emergency_contact_name).trim()
      : null,
    emergency_contact_phone: body.emergency_contact_phone
      ? String(body.emergency_contact_phone).trim()
      : null,
    insurance_provider: body.insurance_provider
      ? String(body.insurance_provider).trim()
      : null,
    insurance_number: body.insurance_number
      ? String(body.insurance_number).trim()
      : null,
    created_at: now,
    updated_at: now,
  };

  db.patients.push(patient);
  saveDb(db);
  res.status(201).json({
    message: 'Pasien berhasil didaftarkan.',
    data: patient,
  });
});

app.get('/api/patients/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const patient = db.patients.find((p) => p.id === id);
  if (!patient) {
    res.status(404).json({ message: 'Pasien tidak ditemukan.' });
    return;
  }
  res.json({
    data: {
      ...patient,
      issues: db.patient_issues.filter((i) => i.patient_id === id && i.is_active),
      encounters: db.encounters
        .filter((e) => e.patient_id === id)
        .sort((a, b) => b.encounter_date.localeCompare(a.encounter_date))
        .slice(0, 10)
        .map((e) => enrichEncounter(db, e)),
    },
  });
});

// ---------- 1. Daily Queue / Flowboard ----------
app.get('/api/queues', (req, res) => {
  const db = getDb();
  const date =
    typeof req.query.date === 'string' && req.query.date.trim()
      ? req.query.date.trim()
      : getTodayIsoDate();
  const departmentId = req.query.department_id ? Number(req.query.department_id) : null;
  const statusFilter =
    typeof req.query.status === 'string' && req.query.status.trim()
      ? req.query.status.trim()
      : null;

  let rows = db.queues.filter((q) => q.queue_date === date);
  if (departmentId) rows = rows.filter((q) => q.department_id === departmentId);
  if (statusFilter) rows = rows.filter((q) => q.status === statusFilter);

  const sorted = sortQueueEntries(rows).map((q) => enrichQueue(db, q));
  res.json({ data: sorted });
});

app.post('/api/queues', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const body = req.body ?? {};
  const patientId = Number(body.patient_id);
  const departmentId = Number(body.department_id);
  const doctorId = body.doctor_id ? Number(body.doctor_id) : null;
  const priority = (body.priority === 'urgent' ? 'urgent' : 'normal') as QueuePriority;
  const queueDate =
    typeof body.queue_date === 'string' && body.queue_date.trim()
      ? body.queue_date.trim()
      : getTodayIsoDate();
  const visitReason = body.visit_reason ? String(body.visit_reason).trim() : null;

  const patient = db.patients.find((p) => p.id === patientId);
  if (!patient) {
    res.status(422).json({ message: 'Silakan pilih pasien yang valid.' });
    return;
  }
  const department = db.departments.find((d) => d.id === departmentId);
  if (!department) {
    res.status(422).json({ message: 'Silakan pilih poli/departemen yang valid.' });
    return;
  }

  const now = timestamp();
  const matchingSched = db.schedules.find(
    (s) =>
      s.department_id === departmentId &&
      s.tanggal === queueDate &&
      s.status === 'active' &&
      (!doctorId || s.doctor_id === doctorId),
  );
  const freeSlot = matchingSched
    ? db.slots.find((sl) => sl.schedule_id === matchingSched.id && sl.status === 'free')
    : undefined;
  if (freeSlot) freeSlot.status = 'busy';

  const pendaftaranId = nextId(db, 'pendaftarans');
  db.pendaftarans.push({
    id: pendaftaranId,
    kode_pendaftaran: createNextRegistrationCode(db, queueDate),
    patient_id: patientId,
    schedule_id: matchingSched?.id ?? 1,
    slot_id: freeSlot?.id ?? 1,
    tanggal_kunjungan: queueDate,
    jenis_pendaftaran: 'offline',
    status_pendaftaran: 'terdaftar',
    waktu_daftar: now,
    waktu_checkin: now,
    validated_by: actor.id,
    waktu_batal: null,
    alasan_batal: null,
    keluhan: visitReason,
    bpjs_verified: true,
  });

  const lastNum = db.queues
    .filter((q) => q.department_id === departmentId && q.queue_date === queueDate)
    .reduce((max, q) => Math.max(max, q.queue_number), 0);

  const nextNum = lastNum + 1;
  const entry: QueueEntry = {
    id: nextId(db, 'queues'),
    patient_id: patientId,
    department_id: departmentId,
    doctor_id: doctorId,
    pendaftaran_id: pendaftaranId,
    schedule_id: matchingSched?.id ?? null,
    slot_id: freeSlot?.id ?? null,
    queue_date: queueDate,
    queue_number: nextNum,
    queue_code: formatQueueCode(department.code, nextNum),
    priority,
    status: 'waiting',
    skipped: false,
    visit_reason: visitReason,
    called_at: null,
    completed_at: null,
    created_at: now,
  };

  db.queues.push(entry);
  db.riwayat_antrians.push({
    id: nextId(db, 'riwayat_antrians'),
    queue_id: entry.id,
    status: 'waiting',
    waktu_perubahan: now,
    diubah_oleh: actor.id,
    actor_name: actor.name,
  });
  recordAudit(db, {
    user: actor,
    patientId,
    table: 'queues',
    recordId: entry.id,
    activity: 'CREATE',
    after: { queue_code: entry.queue_code, priority },
    note: `Antrean langsung (offline) dibuat oleh ${actor.name}`,
  });

  saveDb(db);
  res.status(201).json({
    message: `Pasien masuk antrean (${entry.queue_code}).`,
    data: enrichQueue(db, entry),
  });
});

app.post('/api/queues/call-next', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const departmentId = Number(req.body?.department_id);
  const today = getTodayIsoDate();
  if (!db.departments.some((d) => d.id === departmentId)) {
    res.status(422).json({ message: 'department_id yang valid wajib diisi.' });
    return;
  }

  // Only call patients whose registration is checked-in/validated (or walk-in without pending booking),
  // prioritizing normal waiting ahead of skipped entries.
  const waiting = sortQueueEntries(
    db.queues.filter((q) => {
      if (q.department_id !== departmentId || q.queue_date !== today || q.status !== 'waiting') {
        return false;
      }
      if (q.pendaftaran_id) {
        const pend = db.pendaftarans.find((p) => p.id === q.pendaftaran_id);
        if (pend && pend.status_pendaftaran === 'menunggu') return false;
      }
      return true;
    }),
  ).sort((a, b) => Number(Boolean(a.skipped)) - Number(Boolean(b.skipped)));

  const next = waiting[0];
  if (!next) {
    res.status(404).json({ message: 'Tidak ada pasien siap panggil (sudah check-in) pada poli ini.' });
    return;
  }

  const now = timestamp();
  next.status = 'called';
  next.skipped = false;
  next.called_at = now;
  db.riwayat_antrians.push({
    id: nextId(db, 'riwayat_antrians'),
    queue_id: next.id,
    status: 'called',
    waktu_perubahan: now,
    diubah_oleh: actor.id,
    actor_name: actor.name,
  });
  saveDb(db);
  res.json({
    message: `Memanggil nomor antrean ${next.queue_code}.`,
    data: enrichQueue(db, next),
  });
});

app.patch('/api/queues/:id/status', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? '') as QueueStatus;
  const allowed: QueueStatus[] = [
    'waiting',
    'called',
    'in_consultation',
    'completed',
    'cancelled',
    'no_show',
  ];
  if (!allowed.includes(status)) {
    res.status(422).json({ message: 'Status antrean tidak valid.' });
    return;
  }

  const entry = db.queues.find((q) => q.id === id);
  if (!entry) {
    res.status(404).json({ message: 'Data antrean tidak ditemukan.' });
    return;
  }

  const pend = entry.pendaftaran_id
    ? db.pendaftarans.find((p) => p.id === entry.pendaftaran_id)
    : undefined;
  if (pend && pend.status_pendaftaran === 'menunggu' && (status === 'called' || status === 'in_consultation')) {
    res.status(422).json({ message: 'Pasien belum check-in. Validasi pendaftaran terlebih dahulu.' });
    return;
  }

  const now = timestamp();
  entry.status = status;
  if (status === 'called' && !entry.called_at) entry.called_at = now;
  if (status === 'in_consultation') {
    if (!entry.called_at) entry.called_at = now;
    const hasEnc = db.encounters.some((e) => e.queue_id === entry.id);
    if (!hasEnc) {
      const compact = now.replace(/[-:TZ.]/g, '').slice(0, 14);
      db.encounters.push({
        id: nextId(db, 'encounters'),
        encounter_number: `ENC-${compact}-${randomCode(3)}`,
        patient_id: entry.patient_id,
        queue_id: entry.id,
        department_id: entry.department_id,
        provider_id: entry.doctor_id ?? actor.id,
        jenis_encounter: 'Rawat Jalan',
        encounter_date: now,
        onset_date: getTodayIsoDate(),
        reason: entry.visit_reason,
        sensitivity: 'normal',
        status: 'open',
        waktu_selesai: null,
        created_at: now,
      });
    }
  }
  if (status === 'completed') {
    entry.completed_at = now;
    if (pend) pend.status_pendaftaran = 'selesai';
  }
  if (status === 'cancelled' && pend) {
    pend.status_pendaftaran = 'dibatalkan';
    pend.waktu_batal = now;
    const sl = db.slots.find((s) => s.id === pend.slot_id);
    if (sl) sl.status = 'free';
  }
  db.riwayat_antrians.push({
    id: nextId(db, 'riwayat_antrians'),
    queue_id: entry.id,
    status,
    waktu_perubahan: now,
    diubah_oleh: actor.id,
    actor_name: actor.name,
  });

  saveDb(db);

  res.json({
    message: 'Status antrean diperbarui.',
    data: enrichQueue(db, entry),
  });
});

// ---------- 2. Medical Records (OpenEMR + Tree 3 Pelayanan Medis Summary) ----------
app.get('/api/patients/:id/chart', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const patient = db.patients.find((p) => p.id === id);
  if (!patient) {
    res.status(404).json({ message: 'Pasien tidak ditemukan.' });
    return;
  }

  const issues = [...db.patient_issues]
    .filter((i) => i.patient_id === id)
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.created_at.localeCompare(a.created_at));

  const vital_signs = [...db.vital_signs]
    .filter((v) => v.patient_id === id)
    .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at))
    .slice(0, 15)
    .map((v) => {
      const rec = db.users.find((u) => u.id === v.recorded_by);
      return { ...v, recorder: rec ? { id: rec.id, name: rec.name } : undefined };
    });

  const prescriptions = [...db.prescriptions]
    .filter((rx) => rx.patient_id === id)
    .sort((a, b) => b.start_date.localeCompare(a.start_date) || b.created_at.localeCompare(a.created_at))
    .slice(0, 25)
    .map((rx) => {
      const doc = db.users.find((u) => u.id === rx.provider_id);
      return { ...rx, provider: doc ? { id: doc.id, name: doc.name } : undefined };
    });

  const encounters = db.encounters
    .filter((e) => e.patient_id === id)
    .sort((a, b) => b.encounter_date.localeCompare(a.encounter_date))
    .map((e) => enrichEncounter(db, e));

  const igd_records = db.igd_triages
    .filter((t) => t.patient_id === id)
    .sort((a, b) => b.waktu_triase.localeCompare(a.waktu_triase));

  const inpatient_records = db.rawat_inaps
    .filter((r) => r.patient_id === id)
    .sort((a, b) => b.tanggal_masuk.localeCompare(a.tanggal_masuk))
    .map((r) => ({
      ...r,
      bed_nama: db.locations.find((l) => l.id === r.location_id)?.nama_lokasi ?? 'Bed',
    }));

  const inpatientIds = new Set(inpatient_records.map((r) => r.id));
  const cppt_entries = db.cppt_entries
    .filter((c) => inpatientIds.has(c.inpatient_id))
    .sort((a, b) => b.waktu_catat.localeCompare(a.waktu_catat));

  const surgery_records = db.ruang_operasis
    .filter((o) => o.patient_id === id)
    .sort((a, b) => b.waktu_mulai.localeCompare(a.waktu_mulai))
    .map((o) => ({
      ...o,
      ruang: db.locations.find((l) => l.id === o.location_id)?.nama_lokasi ?? 'OK',
      dokter_bedah_nama: db.users.find((u) => u.id === o.dokter_bedah_id)?.name ?? 'Dokter Bedah',
    }));

  res.json({
    data: {
      ...patient,
      issues,
      vital_signs,
      prescriptions,
      encounters,
      igd_records,
      inpatient_records,
      cppt_entries,
      surgery_records,
    },
  });
});

app.post('/api/patients/:id/issues', (req, res) => {
  const db = getDb();
  const patientId = Number(req.params.id);
  if (!db.patients.some((p) => p.id === patientId)) {
    res.status(404).json({ message: 'Pasien tidak ditemukan.' });
    return;
  }

  const body = req.body ?? {};
  const type = String(body.type ?? '') as IssueType;
  const title = String(body.title ?? '').trim();
  if (!['medical_problem', 'allergy', 'medication', 'surgery'].includes(type) || !title) {
    res.status(422).json({ message: 'Jenis dan judul riwayat medis wajib diisi.' });
    return;
  }

  const severity = body.severity ? (String(body.severity) as IssueSeverity) : null;
  const issue = {
    id: nextId(db, 'patient_issues'),
    patient_id: patientId,
    encounter_id: body.encounter_id ? Number(body.encounter_id) : null,
    type,
    title,
    diagnosis_code: body.diagnosis_code ? String(body.diagnosis_code).trim() : null,
    begdate: body.begdate ? String(body.begdate).trim() : getTodayIsoDate(),
    enddate: body.enddate ? String(body.enddate).trim() : null,
    severity: severity && ['mild', 'moderate', 'severe'].includes(severity) ? severity : null,
    reaction: body.reaction ? String(body.reaction).trim() : null,
    comments: body.comments ? String(body.comments).trim() : null,
    is_active: body.is_active !== false,
    created_at: timestamp(),
  };

  db.patient_issues.push(issue);
  saveDb(db);
  res.status(201).json({ message: 'Riwayat medis pasien ditambahkan.', data: issue });
});

app.patch('/api/issues/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const issue = db.patient_issues.find((i) => i.id === id);
  if (!issue) {
    res.status(404).json({ message: 'Data riwayat tidak ditemukan.' });
    return;
  }
  const body = req.body ?? {};
  if (typeof body.is_active === 'boolean') issue.is_active = body.is_active;
  if ('enddate' in body) issue.enddate = body.enddate ? String(body.enddate) : null;
  if ('comments' in body) issue.comments = body.comments ? String(body.comments) : null;
  if ('severity' in body && ['mild', 'moderate', 'severe', null].includes(body.severity)) {
    issue.severity = body.severity;
  }
  saveDb(db);
  res.json({ message: 'Riwayat medis diperbarui.', data: issue });
});

app.post('/api/encounters', (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const patientId = Number(body.patient_id);
  const departmentId = Number(body.department_id);
  const providerId = Number(body.provider_id);
  const queueId = body.queue_id ? Number(body.queue_id) : null;

  if (!db.patients.some((p) => p.id === patientId)) {
    res.status(422).json({ message: 'patient_id yang valid wajib diisi.' });
    return;
  }
  if (!db.departments.some((d) => d.id === departmentId)) {
    res.status(422).json({ message: 'department_id yang valid wajib diisi.' });
    return;
  }
  if (!db.users.some((u) => u.id === providerId)) {
    res.status(422).json({ message: 'provider_id yang valid wajib diisi.' });
    return;
  }

  // If queue already has an encounter, return it cleanly instead of duplicating
  if (queueId) {
    const existing = db.encounters.find((e) => e.queue_id === queueId);
    if (existing) {
      res.status(200).json({
        message: 'Melanjutkan kunjungan yang sedang berjalan.',
        data: enrichEncounter(db, existing),
      });
      return;
    }
    const queue = db.queues.find((q) => q.id === queueId);
    if (queue) {
      queue.status = 'in_consultation';
      if (!queue.called_at) queue.called_at = timestamp();
    }
  }

  const now = timestamp();
  const compact = now.replace(/[-:TZ.]/g, '').slice(0, 14);
  const encounter: Encounter = {
    id: nextId(db, 'encounters'),
    encounter_number: `ENC-${compact}-${randomCode(3)}`,
    patient_id: patientId,
    queue_id: queueId,
    department_id: departmentId,
    provider_id: providerId,
    encounter_date: now,
    onset_date: body.onset_date ? String(body.onset_date).trim() : null,
    reason: body.reason ? String(body.reason).trim() : null,
    sensitivity: body.sensitivity === 'high' ? 'high' : 'normal',
    status: 'open',
    created_at: now,
  };

  db.encounters.push(encounter);
  saveDb(db);
  res.status(201).json({
    message: 'Kunjungan medis berhasil dibuat.',
    data: enrichEncounter(db, encounter),
  });
});

app.get('/api/encounters/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const encounter = db.encounters.find((e) => e.id === id);
  if (!encounter) {
    res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    return;
  }
  res.json({ data: enrichEncounter(db, encounter) });
});

app.post('/api/encounters/:id/close', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const encounter = db.encounters.find((e) => e.id === id);
  if (!encounter) {
    res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    return;
  }

  encounter.status = 'closed';
  if (encounter.queue_id) {
    const q = db.queues.find((item) => item.id === encounter.queue_id);
    if (q) {
      q.status = 'completed';
      q.completed_at = timestamp();
    }
  }
  saveDb(db);
  res.json({
    message: 'Kunjungan ditutup dan antrean ditandai selesai.',
    data: enrichEncounter(db, encounter),
  });
});

app.post('/api/encounters/:id/vitals', (req, res) => {
  const db = getDb();
  const encounterId = Number(req.params.id);
  const encounter = db.encounters.find((e) => e.id === encounterId);
  if (!encounter) {
    res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    return;
  }

  const body = req.body ?? {};
  const toNum = (v: unknown): number | null => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const weightKg = toNum(body.weight_kg);
  const heightCm = toNum(body.height_cm);
  const vital = {
    id: nextId(db, 'vital_signs'),
    encounter_id: encounterId,
    patient_id: encounter.patient_id,
    recorded_by: Number(body.recorded_by) || encounter.provider_id,
    recorded_at: timestamp(),
    bps: toNum(body.bps),
    bpd: toNum(body.bpd),
    pulse: toNum(body.pulse),
    respiration: toNum(body.respiration),
    temperature: toNum(body.temperature),
    temp_method: body.temp_method ? String(body.temp_method).trim() : null,
    oxygen_saturation: toNum(body.oxygen_saturation),
    weight_kg: weightKg,
    height_cm: heightCm,
    bmi: calculateBmi(weightKg, heightCm),
    notes: body.notes ? String(body.notes).trim() : null,
  };

  db.vital_signs.push(vital);
  saveDb(db);
  res.status(201).json({ message: 'Tanda vital berhasil dicatat.', data: vital });
});

app.post('/api/encounters/:id/soap', (req, res) => {
  const db = getDb();
  const encounterId = Number(req.params.id);
  const encounter = db.encounters.find((e) => e.id === encounterId);
  if (!encounter) {
    res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    return;
  }

  const body = req.body ?? {};
  const subjective = body.subjective ? String(body.subjective).trim() : null;
  const objective = body.objective ? String(body.objective).trim() : null;
  const assessment = body.assessment ? String(body.assessment).trim() : null;
  const plan = body.plan ? String(body.plan).trim() : null;
  if (!subjective && !objective && !assessment && !plan) {
    res.status(422).json({ message: 'Isi minimal satu bagian SOAP sebelum menyimpan.' });
    return;
  }

  const soap = {
    id: nextId(db, 'soap_notes'),
    encounter_id: encounterId,
    provider_id: Number(body.provider_id) || encounter.provider_id,
    subjective,
    objective,
    assessment,
    plan,
    icd10_code: body.icd10_code ? String(body.icd10_code).trim().toUpperCase() : null,
    created_at: timestamp(),
  };

  db.soap_notes.push(soap);
  saveDb(db);
  res.status(201).json({ message: 'Catatan SOAP berhasil disimpan.', data: soap });
});

app.post('/api/encounters/:id/prescriptions', (req, res) => {
  const db = getDb();
  const encounterId = Number(req.params.id);
  const encounter = db.encounters.find((e) => e.id === encounterId);
  if (!encounter) {
    res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    return;
  }

  const body = req.body ?? {};
  const drugName = String(body.drug_name ?? '').trim();
  const dosage = String(body.dosage ?? '').trim();
  const frequency = String(body.frequency ?? '').trim();
  const quantity = Number(body.quantity);

  if (!drugName || !dosage || !frequency || !Number.isFinite(quantity) || quantity < 1) {
    res.status(422).json({
      message: 'Nama obat, dosis, aturan pakai, dan jumlah (>= 1) wajib diisi.',
    });
    return;
  }

  const rx = {
    id: nextId(db, 'prescriptions'),
    encounter_id: encounterId,
    patient_id: encounter.patient_id,
    provider_id: Number(body.provider_id) || encounter.provider_id,
    drug_name: drugName,
    dosage,
    form: body.form ? String(body.form).trim() : null,
    route: body.route ? String(body.route).trim() : 'Oral',
    frequency,
    quantity: Math.floor(quantity),
    refills: Number.isFinite(Number(body.refills)) ? Math.max(0, Math.floor(Number(body.refills))) : 0,
    instructions: body.instructions ? String(body.instructions).trim() : null,
    start_date: body.start_date ? String(body.start_date).trim() : getTodayIsoDate(),
    created_at: timestamp(),
  };

  db.prescriptions.push(rx);
  saveDb(db);
  res.status(201).json({ message: 'Resep obat ditambahkan.', data: rx });
});

// ---------- 3. Medical Services & Fee Sheet ----------
app.get('/api/medical-services', (req, res) => {
  const db = getDb();
  const category =
    typeof req.query.category === 'string' && req.query.category.trim()
      ? req.query.category.trim()
      : null;
  const activeOnly = req.query.active_only !== 'false';

  let list = [...db.medical_services];
  if (category) list = list.filter((s) => s.category === category);
  if (activeOnly) list = list.filter((s) => s.is_active);
  list.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  res.json({ data: list });
});

app.post('/api/medical-services', (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const code = String(body.code ?? '').trim().toUpperCase();
  const name = String(body.name ?? '').trim();
  const category = String(body.category ?? '') as ServiceCategory;
  const price = Number(body.price);

  if (!code || !name || !Number.isFinite(price) || price < 0) {
    res.status(422).json({ message: 'Kode, nama layanan, dan tarif tidak negatif wajib diisi.' });
    return;
  }
  if (!['consultation', 'procedure', 'laboratory', 'radiology', 'nursing'].includes(category)) {
    res.status(422).json({ message: 'Kategori layanan tidak valid.' });
    return;
  }
  if (db.medical_services.some((s) => s.code.toUpperCase() === code)) {
    res.status(422).json({ message: `Kode layanan ${code} sudah terdaftar.` });
    return;
  }

  const now = timestamp();
  const svc = {
    id: nextId(db, 'medical_services'),
    code,
    name,
    category,
    description: body.description ? String(body.description).trim() : null,
    price,
    is_active: body.is_active !== false,
    created_at: now,
    updated_at: now,
  };

  db.medical_services.push(svc);
  saveDb(db);
  res.status(201).json({ message: 'Layanan medis berhasil ditambahkan.', data: svc });
});

app.patch('/api/medical-services/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const svc = db.medical_services.find((s) => s.id === id);
  if (!svc) {
    res.status(404).json({ message: 'Layanan medis tidak ditemukan.' });
    return;
  }

  const body = req.body ?? {};
  if (typeof body.code === 'string' && body.code.trim()) {
    const nextCode = body.code.trim().toUpperCase();
    if (db.medical_services.some((s) => s.id !== id && s.code.toUpperCase() === nextCode)) {
      res.status(422).json({ message: `Kode layanan ${nextCode} sudah digunakan.` });
      return;
    }
    svc.code = nextCode;
  }
  if (typeof body.name === 'string' && body.name.trim()) svc.name = body.name.trim();
  if (
    typeof body.category === 'string' &&
    ['consultation', 'procedure', 'laboratory', 'radiology', 'nursing'].includes(body.category)
  ) {
    svc.category = body.category as ServiceCategory;
  }
  if ('description' in body) svc.description = body.description ? String(body.description).trim() : null;
  if (body.price !== undefined && Number.isFinite(Number(body.price)) && Number(body.price) >= 0) {
    svc.price = Number(body.price);
  }
  if (typeof body.is_active === 'boolean') svc.is_active = body.is_active;
  svc.updated_at = timestamp();

  saveDb(db);
  res.json({ message: 'Layanan medis diperbarui.', data: svc });
});

app.get('/api/encounters/:id/services', (req, res) => {
  const db = getDb();
  const encounterId = Number(req.params.id);
  if (!db.encounters.some((e) => e.id === encounterId)) {
    res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    return;
  }

  const items = db.encounter_services
    .filter((i) => i.encounter_id === encounterId)
    .map((es) => ({
      ...es,
      service: db.medical_services.find((m) => m.id === es.medical_service_id),
      provider: es.provider_id
        ? (() => {
            const doc = db.users.find((u) => u.id === es.provider_id);
            return doc ? { id: doc.id, name: doc.name } : undefined;
          })()
        : undefined,
    }));

  res.json({
    data: items,
    summary: calculateFeeSheetSummary(items),
  });
});

app.post('/api/encounters/:id/services', (req, res) => {
  const db = getDb();
  const encounterId = Number(req.params.id);
  const encounter = db.encounters.find((e) => e.id === encounterId);
  if (!encounter) {
    res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    return;
  }

  const body = req.body ?? {};
  const serviceId = Number(body.medical_service_id);
  const service = db.medical_services.find((s) => s.id === serviceId);
  if (!service) {
    res.status(422).json({ message: 'Silakan pilih layanan medis yang valid.' });
    return;
  }

  const quantity = Math.max(1, Math.floor(Number(body.quantity) || 1));
  const discount = Math.max(0, Number(body.discount) || 0);
  const item = {
    id: nextId(db, 'encounter_services'),
    encounter_id: encounterId,
    medical_service_id: serviceId,
    provider_id: body.provider_id ? Number(body.provider_id) : encounter.provider_id,
    quantity,
    unit_price: service.price,
    discount,
    total_price: calculateLineTotal(service.price, quantity, discount),
    clinical_notes: body.clinical_notes ? String(body.clinical_notes).trim() : null,
    billing_status: 'unbilled' as const,
    created_at: timestamp(),
  };

  db.encounter_services.push(item);
  saveDb(db);
  res.status(201).json({
    message: 'Layanan medis ditambahkan ke lembar biaya.',
    data: { ...item, service },
  });
});

app.post('/api/encounters/:id/services/mark-paid', (req, res) => {
  const db = getDb();
  const encounterId = Number(req.params.id);
  if (!db.encounters.some((e) => e.id === encounterId)) {
    res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    return;
  }

  let updated = 0;
  for (const item of db.encounter_services) {
    if (item.encounter_id === encounterId && item.billing_status !== 'paid') {
      item.billing_status = 'paid';
      updated += 1;
    }
  }
  saveDb(db);
  res.json({
    message: updated > 0 ? `${updated} item layanan ditandai lunas.` : 'Semua item sudah lunas.',
  });
});

app.delete('/api/encounter-services/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const idx = db.encounter_services.findIndex((item) => item.id === id);
  if (idx === -1) {
    res.status(404).json({ message: 'Item lembar biaya tidak ditemukan.' });
    return;
  }
  if (db.encounter_services[idx].billing_status === 'paid') {
    res.status(422).json({ message: 'Item layanan yang sudah lunas tidak dapat dihapus.' });
    return;
  }
  db.encounter_services.splice(idx, 1);
  saveDb(db);
  res.json({ message: 'Layanan dihapus dari kunjungan.' });
});

// ---------- Gemini Clinical Intelligence Endpoints ----------
function handleAiError(res: express.Response, err: unknown) {
  const msg = err instanceof Error ? err.message : 'Permintaan asisten klinis gagal.';
  const status = msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') ? 403 : 500;
  res.status(status).json({ message: msg });
}

app.post('/api/ai/clinical-review', async (req, res) => {
  try {
    const db = getDb();
    const encounterId = Number(req.body?.encounter_id);
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const encounter = db.encounters.find((e) => e.id === encounterId);
    if (!encounter) {
      res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
      return;
    }
    const enriched = enrichEncounter(db, encounter);
    const patient = enriched.patient;
    const context = {
      patient: patient
        ? {
            name: `${patient.first_name} ${patient.last_name}`,
            dob: patient.dob,
            gender: patient.gender,
            blood_type: patient.blood_type,
            active_issues: patient.issues?.map((i) => ({
              type: i.type,
              title: i.title,
              severity: i.severity,
              reaction: i.reaction,
            })),
          }
        : null,
      encounter: {
        number: enriched.encounter_number,
        reason: enriched.reason,
        vitals: enriched.vital_signs?.[0] ?? null,
        soap_notes: enriched.soap_notes?.map((s) => ({
          subjective: s.subjective,
          objective: s.objective,
          assessment: s.assessment,
          plan: s.plan,
          icd10_code: s.icd10_code,
        })),
        prescriptions: enriched.prescriptions?.map((r) => `${r.drug_name} ${r.dosage} ${r.frequency}`),
        services: enriched.encounter_services?.map((s) => s.service?.name).filter(Boolean),
      },
    };

    const result = await runClinicalReasoning({
      systemInstruction:
        'Anda adalah peninjau dukungan keputusan klinis untuk klinik rawat jalan berbasis OpenEMR di Indonesia. Jawab seluruhnya dalam Bahasa Indonesia yang jelas dan terstruktur, mencakup: (1) Pemeriksaan keamanan alergi & interaksi obat, (2) Diagnosis banding yang perlu dipertimbangkan, (3) Saran pemeriksaan penunjang atau tindak lanjut yang terlewat, (4) Kelengkapan dokumentasi / kode ICD-10. Ingatkan secara singkat bahwa hasil ini merupakan dukungan keputusan bagi dokter.',
      prompt: `${JSON.stringify(context, null, 2)}${question ? `\n\nPertanyaan klinisi: ${question}` : ''}`,
    });

    res.json(result);
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/chart-summary', async (req, res) => {
  try {
    const db = getDb();
    const patientId = Number(req.body?.patient_id);
    const patient = db.patients.find((p) => p.id === patientId);
    if (!patient) {
      res.status(404).json({ message: 'Pasien tidak ditemukan.' });
      return;
    }

    const chart = {
      patient: {
        name: `${patient.first_name} ${patient.last_name}`,
        mrn: patient.mrn,
        dob: patient.dob,
        gender: patient.gender,
        blood_type: patient.blood_type,
      },
      issues: db.patient_issues
        .filter((i) => i.patient_id === patientId)
        .map((i) => ({ type: i.type, title: i.title, is_active: i.is_active, severity: i.severity, reaction: i.reaction })),
      vitals: db.vital_signs
        .filter((v) => v.patient_id === patientId)
        .slice(0, 5)
        .map((v) => ({ date: v.recorded_at, bp: `${v.bps}/${v.bpd}`, pulse: v.pulse, temp: v.temperature, spo2: v.oxygen_saturation, bmi: v.bmi })),
      prescriptions: db.prescriptions
        .filter((r) => r.patient_id === patientId)
        .slice(0, 10)
        .map((r) => `${r.drug_name} ${r.dosage} (${r.frequency})`),
      encounters: db.encounters
        .filter((e) => e.patient_id === patientId)
        .slice(0, 6)
        .map((e) => ({ date: e.encounter_date, reason: e.reason, status: e.status })),
    };

    const result = await runClinicalReasoning({
      systemInstruction:
        'Anda adalah pembuat ringkasan rekam medis klinis untuk serah terima pasien rawat jalan di OpenEMR. Tulis seluruhnya dalam Bahasa Indonesia dengan struktur ringkas: Peringatan Kritis (alergi/risiko tinggi), Kondisi Kronis & Obat Aktif, Tren Tanda Vital Terbaru, dan Fokus Klinis Berikutnya.',
      prompt: JSON.stringify(chart, null, 2),
    });

    res.json(result);
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/suggest-icd10', async (req, res) => {
  try {
    const clinicalText = String(req.body?.clinical_text ?? '').trim();
    if (!clinicalText) {
      res.status(422).json({ message: 'Isi catatan klinis atau asesmen terlebih dahulu.' });
      return;
    }
    const result = await suggestIcd10Codes(clinicalText);
    res.json(result);
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/ai/suggest-triage', async (req, res) => {
  try {
    const visitReason = String(req.body?.visit_reason ?? '').trim();
    if (!visitReason) {
      res.status(422).json({ message: 'Masukkan keluhan kunjungan terlebih dahulu.' });
      return;
    }
    const result = await suggestQueueTriage(visitReason);
    res.json(result);
  } catch (err) {
    handleAiError(res, err);
  }
});

app.get('/api/laravel-files', (_req, res) => {
  const laravelDir = path.resolve(process.cwd(), 'laravel');
  if (!fs.existsSync(laravelDir)) {
    res.json({ files: [] });
    return;
  }

  const results: Array<{ path: string; category: string; content: string }> = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else {
        const relPath = path.relative(laravelDir, fullPath).replaceAll('\\', '/');
        let category = 'Konfigurasi';
        if (relPath.startsWith('app/Http/Controllers/')) category = 'Controller MVC';
        else if (relPath.startsWith('app/Http/Middleware/') || relPath.startsWith('app/Http/Requests/')) category = 'Middleware & Request';
        else if (relPath.startsWith('app/Http/Resources/') || relPath.startsWith('app/Http/')) category = 'Resource & Trait';
        else if (relPath.startsWith('app/Services/') || relPath.startsWith('app/Support/')) category = 'Service & Support';
        else if (relPath.startsWith('app/Models/')) category = 'Model Eloquent';
        else if (relPath.startsWith('database/migrations/')) category = 'Migrasi MySQL';
        else if (relPath.startsWith('database/seeders/') || relPath.startsWith('app/Console/')) category = 'Seeder & Artisan';
        else if (relPath.startsWith('routes/') || relPath.startsWith('bootstrap/')) category = 'Routing';

        results.push({
          path: relPath,
          category,
          content: fs.readFileSync(fullPath, 'utf8'),
        });
      }
    }
  };

  walk(laravelDir);
  results.sort((a, b) => a.path.localeCompare(b.path));
  res.json({ files: results });
});

// Mount Tree 2 (Antrean & Pendaftaran Salina) & Tree 3 (Pelayanan Medis & Hak Akses)
app.use('/api', salinaQueueRouter);
app.use('/api', medicalServicesRouter);

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'Endpoint API tidak ditemukan.' });
});

// ---------- Vite Middleware / Static Serving ----------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        ...(process.env.DISABLE_HMR === 'true' ? { hmr: false } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`MedChart Clinic server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
