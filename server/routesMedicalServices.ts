import { Router } from 'express';
import { getDb, getTodayIsoDate, nextId, randomCode, saveDb, timestamp } from './db';
import {
  buildBedList,
  enrichQueue,
  getActorUser,
  hasModuleAccess,
  recordAudit,
} from './helpers';
import { calculateBmi } from '../src/lib/clinicMath';
import {
  TRIAGE_LABELS,
  TRIAGE_PRIORITY_CODE,
  calculateTriageSuggestion,
  canTransitionBedStatus,
  canTransitionSurgeryStatus,
  intervalsOverlap,
} from '../src/lib/clinicRules';
import type {
  BedStatus,
  IgdDisposition,
  IgdTriageRecord,
  ModulePermissionKey,
  SurgeryStatus,
  TriageCategory,
} from '../src/types/clinic';

export const medicalServicesRouter = Router();

// ---------- Dashboard & Referensi (Tree 3) ----------
medicalServicesRouter.get('/dashboard', (_req, res) => {
  const db = getDb();
  const today = getTodayIsoDate();
  const activeIgd = db.igd_triages.filter((t) => t.status_lanjut === 'Ditangani IGD');
  const todayQueues = db.queues.filter((q) => q.queue_date === today);
  const bedSummary = buildBedList(db);
  const bedCounts = bedSummary.beds.reduce<Record<BedStatus, number>>(
    (acc, b) => {
      acc[b.status] += 1;
      return acc;
    },
    { Kosong: 0, Terisi: 0, Dibersihkan: 0, Pemeliharaan: 0 },
  );

  res.json({
    data: {
      igd_aktif: activeIgd.length,
      igd_merah: activeIgd.filter((i) => i.kategori === 'merah').length,
      antrian_aktif: todayQueues.filter((q) => ['waiting', 'called'].includes(q.status)).length,
      antrian_selesai: todayQueues.filter((q) => q.status === 'completed').length,
      bor: bedSummary.bor,
      alos: bedSummary.alos,
      bed: bedCounts,
      total_bed: bedSummary.beds.length,
      operasi_hari_ini: db.ruang_operasis.filter((o) => o.waktu_mulai.startsWith(today)).length,
      operasi_berlangsung: db.ruang_operasis.filter((o) => o.status_operasi === 'Berlangsung').length,
    },
  });
});

medicalServicesRouter.get('/referensi', (_req, res) => {
  const db = getDb();
  res.json({
    data: {
      locations: db.locations,
      medications: db.medications,
      practitioners: db.users,
    },
  });
});

// ---------- 1. IGD & Triase (Tree 3: BVA-1 Saran + Override Wajib Alasan + Disposisi) ----------
medicalServicesRouter.post('/igd/saran-triase', (req, res) => {
  const body = req.body ?? {};
  const bpMatch = /^(\d{2,3})\/(\d{2,3})$/.exec(String(body.tekanan_darah ?? '').trim());
  const nadi = Number(body.frekuensi_nadi);
  const spo2 = body.spo2 === '' || body.spo2 === null || body.spo2 === undefined ? null : Number(body.spo2);
  const gcs = body.skor_gcs === '' || body.skor_gcs === null || body.skor_gcs === undefined ? null : Number(body.skor_gcs);

  if (!bpMatch) {
    res.status(422).json({ message: 'Tekanan darah harus berformat 120/80.' });
    return;
  }
  if (!Number.isInteger(nadi) || nadi < 0 || nadi > 300) {
    res.status(422).json({ message: 'Frekuensi nadi harus bilangan bulat antara 0–300.' });
    return;
  }
  if (spo2 !== null && (!Number.isInteger(spo2) || spo2 < 0 || spo2 > 100)) {
    res.status(422).json({ message: 'Nilai SpO2 harus bilangan bulat 0%–100%.' });
    return;
  }
  if (gcs !== null && (!Number.isInteger(gcs) || gcs < 3 || gcs > 15)) {
    res.status(422).json({ message: 'Skor GCS harus antara 3–15.' });
    return;
  }

  const sistolik = Number(bpMatch[1]);
  const hasil = calculateTriageSuggestion({ spo2, gcs, nadi, sistolik });
  res.json({
    data: {
      kategori_saran: hasil.kategori,
      label: hasil.kategori ? TRIAGE_LABELS[hasil.kategori] : null,
      perlu_penilaian_manual: hasil.manual,
      peringatan_kritis: hasil.warning,
    },
  });
});

medicalServicesRouter.get('/igd', (req, res) => {
  const db = getDb();
  const statusFilter = typeof req.query.status_lanjut === 'string' && req.query.status_lanjut.trim()
    ? req.query.status_lanjut.trim()
    : null;
  const rank: Record<TriageCategory, number> = { merah: 0, kuning: 1, hijau: 2, hitam: 3 };

  let rows = db.igd_triages.map((t) => {
    const p = db.patients.find((item) => item.id === t.patient_id);
    return {
      ...t,
      patient: p
        ? {
            id: p.id,
            mrn: p.mrn,
            first_name: p.first_name,
            last_name: p.last_name,
            dob: p.dob,
            gender: p.gender,
          }
        : undefined,
    };
  });

  if (statusFilter) {
    rows = rows.filter((r) => r.status_lanjut === statusFilter);
  }
  rows.sort(
    (a, b) =>
      (rank[a.kategori] ?? 9) - (rank[b.kategori] ?? 9) ||
      b.waktu_triase.localeCompare(a.waktu_triase),
  );

  res.json({ data: rows });
});

medicalServicesRouter.post('/igd', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  if (!hasModuleAccess(actor, 'igd')) {
    recordAudit(db, {
      user: actor,
      table: 'layanan_igd_triase',
      activity: 'ACCESS_DENIED',
      note: 'Akses triase IGD ditolak (403)',
    });
    saveDb(db);
    res.status(403).json({ message: 'Anda tidak memiliki izin akses modul IGD.' });
    return;
  }

  const body = req.body ?? {};
  const patientId = Number(body.id_pasien);
  const keluhan = String(body.keluhan_utama ?? '').trim();
  const penentuKlinis = String(body.penentu_klinis ?? '').trim();
  const tindakanAwal = String(body.tindakan_awal ?? '').trim();
  const bpText = String(body.tekanan_darah ?? '').trim();
  const bpMatch = /^(\d{2,3})\/(\d{2,3})$/.exec(bpText);
  const nadi = Number(body.frekuensi_nadi);
  const suhu = body.suhu_tubuh === '' || body.suhu_tubuh === null || body.suhu_tubuh === undefined ? null : Number(body.suhu_tubuh);
  const spo2 = body.spo2 === '' || body.spo2 === null || body.spo2 === undefined ? null : Number(body.spo2);
  const gcs = body.skor_gcs === '' || body.skor_gcs === null || body.skor_gcs === undefined ? null : Number(body.skor_gcs);

  if (!db.patients.some((p) => p.id === patientId)) {
    res.status(422).json({ message: 'Silakan pilih pasien yang valid.' });
    return;
  }
  if (!keluhan || !penentuKlinis) {
    res.status(422).json({ message: 'Keluhan utama dan nama penentu klinis wajib diisi.' });
    return;
  }
  if (!bpMatch) {
    res.status(422).json({ message: 'Tekanan darah harus berformat 120/80.' });
    return;
  }
  if (!Number.isInteger(nadi) || nadi < 0 || nadi > 300) {
    res.status(422).json({ message: 'Frekuensi nadi harus antara 0–300.' });
    return;
  }
  if (spo2 !== null && (!Number.isInteger(spo2) || spo2 < 0 || spo2 > 100)) {
    res.status(422).json({ message: 'Nilai SpO2 harus 0%–100%.' });
    return;
  }
  if (gcs !== null && (!Number.isInteger(gcs) || gcs < 3 || gcs > 15)) {
    res.status(422).json({ message: 'Skor GCS harus antara 3–15.' });
    return;
  }

  const bps = Number(bpMatch[1]);
  const bpd = Number(bpMatch[2]);
  const saran = calculateTriageSuggestion({ spo2, gcs, nadi, sistolik: bps });
  const requestedCategory = body.kategori_triase ? (String(body.kategori_triase) as TriageCategory) : null;
  const finalCategory = requestedCategory ?? saran.kategori;

  if (!finalCategory) {
    res.status(422).json({
      message: 'SpO2/GCS belum lengkap: kategori triase wajib ditetapkan oleh tenaga kesehatan.',
    });
    return;
  }

  const override = saran.kategori !== null && finalCategory !== saran.kategori;
  const alasanOverride = body.alasan_override ? String(body.alasan_override).trim() : '';
  if (override && alasanOverride.length < 5) {
    res.status(422).json({
      message: `Kategori berbeda dari saran sistem (${saran.kategori}); alasan override wajib diisi minimal 5 karakter.`,
    });
    return;
  }

  const now = timestamp();
  const compact = now.replace(/[-:TZ.]/g, '').slice(0, 14);
  const igdLoc = db.locations.find((l) => l.jenis_lokasi === 'IGD');

  const encounterId = nextId(db, 'encounters');
  db.encounters.push({
    id: encounterId,
    encounter_number: `ENC-${compact}-${randomCode(3)}`,
    patient_id: patientId,
    queue_id: null,
    department_id: 1,
    provider_id: actor.id,
    location_id: igdLoc?.id ?? null,
    jenis_encounter: 'Emergency',
    encounter_date: now,
    onset_date: getTodayIsoDate(),
    reason: keluhan,
    sensitivity: finalCategory === 'merah' ? 'high' : 'normal',
    status: 'open',
    waktu_selesai: null,
    created_at: now,
  });

  db.vital_signs.push({
    id: nextId(db, 'vital_signs'),
    encounter_id: encounterId,
    patient_id: patientId,
    recorded_by: actor.id,
    recorded_at: now,
    bps,
    bpd,
    pulse: nadi,
    respiration: null,
    temperature: suhu,
    temp_method: suhu ? 'Timpanik' : null,
    oxygen_saturation: spo2,
    gcs,
    weight_kg: null,
    height_cm: null,
    bmi: null,
    notes: `Triase IGD (${TRIAGE_LABELS[finalCategory]}) oleh ${penentuKlinis}`,
  });

  const record: IgdTriageRecord = {
    id: nextId(db, 'igd_triages'),
    encounter_id: encounterId,
    patient_id: patientId,
    waktu_triase: now,
    kategori: finalCategory,
    prioritas: TRIAGE_PRIORITY_CODE[finalCategory],
    keluhan_utama: keluhan,
    tindakan_awal: tindakanAwal,
    status_lanjut: 'Ditangani IGD',
    kategori_saran: saran.kategori,
    perlu_penilaian_manual: saran.manual,
    override,
    alasan_override: override ? alasanOverride : null,
    penentu_klinis: penentuKlinis,
    dicatat_oleh: actor.id,
    peringatan_kritis: finalCategory === 'merah' || saran.warning,
    vital: {
      tekanan_darah: `${bps}/${bpd}`,
      bps,
      bpd,
      nadi,
      suhu,
      spo2,
      gcs,
    },
  };
  db.igd_triages.push(record);

  recordAudit(db, {
    user: actor,
    patientId,
    encounterId,
    table: 'layanan_igd_triase',
    recordId: record.id,
    activity: 'CREATE',
    after: { final: finalCategory, saran: saran.kategori, override, penentu: penentuKlinis },
    note: `Triase IGD ${finalCategory} oleh ${penentuKlinis}`,
  });

  saveDb(db);
  res.status(201).json({
    message:
      `Triase tersimpan: ${TRIAGE_LABELS[finalCategory]}` +
      (override ? ' (berbeda dari saran sistem, alasan tercatat)' : '') +
      (record.peringatan_kritis ? '. PERINGATAN DINI: parameter vital kritis!' : ''),
    data: record,
  });
});

medicalServicesRouter.patch('/igd/:id/disposisi', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const allowed: IgdDisposition[] = [
    'Ditangani IGD',
    'Rawat Jalan',
    'Transfer Rawat Inap',
    'Rujuk Ruang Operasi',
    'Pulang',
  ];
  const nextStatus = String(req.body?.status_lanjut ?? '') as IgdDisposition;
  const record = db.igd_triages.find((t) => t.id === id);
  if (!record) {
    res.status(404).json({ message: 'Data triase IGD tidak ditemukan.' });
    return;
  }
  if (!allowed.includes(nextStatus)) {
    res.status(422).json({ message: 'Disposisi IGD tidak valid.' });
    return;
  }
  if (record.status_lanjut !== 'Ditangani IGD') {
    res.status(422).json({
      message: `Disposisi sudah ditetapkan (${record.status_lanjut}) dan tidak dapat diubah.`,
    });
    return;
  }

  const prev = record.status_lanjut;
  record.status_lanjut = nextStatus;
  if (nextStatus === 'Pulang') {
    const enc = db.encounters.find((e) => e.id === record.encounter_id);
    if (enc) {
      enc.status = 'closed';
      enc.waktu_selesai = timestamp();
    }
  }

  recordAudit(db, {
    user: actor,
    patientId: record.patient_id,
    encounterId: record.encounter_id,
    table: 'layanan_igd_triase',
    recordId: record.id,
    activity: 'UPDATE',
    before: { status: prev },
    after: { status: nextStatus },
    note: `Disposisi IGD: ${nextStatus}`,
  });

  saveDb(db);
  res.json({
    message: `Disposisi IGD diperbarui menjadi ${nextStatus}.`,
    data: record,
  });
});

// ---------- 2. Rawat Jalan (Tree 3: Panggil -> Mulai -> Selesai + OpenEMR Sync) ----------
medicalServicesRouter.post('/rawat-jalan/:id/selesai', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  if (!hasModuleAccess(actor, 'rawat_jalan')) {
    res.status(403).json({ message: 'Anda tidak memiliki izin akses modul Rawat Jalan.' });
    return;
  }

  const queueId = Number(req.params.id);
  const queue = db.queues.find((q) => q.id === queueId);
  if (!queue) {
    res.status(404).json({ message: 'Data antrean tidak ditemukan.' });
    return;
  }
  if (queue.status !== 'in_consultation') {
    res.status(422).json({ message: 'Pasien belum berstatus Sedang Diperiksa.' });
    return;
  }

  const body = req.body ?? {};
  const keluhan = String(body.anamnesis_keluhan ?? '').trim();
  const kodeIcd = String(body.diagnosis_kode ?? '').trim().toUpperCase();
  const namaDiagnosis = String(body.diagnosis_nama ?? '').trim();
  const tindakanMedis = body.tindakan_medis ? String(body.tindakan_medis).trim() : null;
  const tarif = Number(body.tarif);

  if (!keluhan || !namaDiagnosis || !/^[A-Z]\d{2}(\.\d{1,2})?$/.test(kodeIcd)) {
    res.status(422).json({
      message: 'Anamnesis, nama diagnosis, dan kode ICD-10 valid (contoh: J00 atau A09.0) wajib diisi.',
    });
    return;
  }
  if (!Number.isFinite(tarif) || tarif < 0) {
    res.status(422).json({ message: 'Tarif pemeriksaan harus bernilai 0 atau lebih.' });
    return;
  }

  const now = timestamp();
  let encounter = db.encounters.find((e) => e.queue_id === queue.id);
  if (!encounter) {
    const compact = now.replace(/[-:TZ.]/g, '').slice(0, 14);
    encounter = {
      id: nextId(db, 'encounters'),
      encounter_number: `ENC-${compact}-${randomCode(3)}`,
      patient_id: queue.patient_id,
      queue_id: queue.id,
      department_id: queue.department_id,
      provider_id: queue.doctor_id ?? actor.id,
      jenis_encounter: 'Rawat Jalan',
      encounter_date: now,
      onset_date: getTodayIsoDate(),
      reason: keluhan,
      sensitivity: 'normal',
      status: 'open',
      waktu_selesai: null,
      created_at: now,
    };
    db.encounters.push(encounter);
  } else {
    encounter.reason = keluhan;
  }

  // Optional vitals
  const bpMatch = body.tekanan_darah ? /^(\d{2,3})\/(\d{2,3})$/.exec(String(body.tekanan_darah).trim()) : null;
  const nadi = body.frekuensi_nadi ? Number(body.frekuensi_nadi) : null;
  const suhu = body.suhu_tubuh ? Number(body.suhu_tubuh) : null;
  const spo2 = body.spo2 ? Number(body.spo2) : null;
  const weightKg = body.weight_kg ? Number(body.weight_kg) : null;
  const heightCm = body.height_cm ? Number(body.height_cm) : null;

  if (bpMatch || nadi || suhu || spo2 || weightKg || heightCm) {
    db.vital_signs.push({
      id: nextId(db, 'vital_signs'),
      encounter_id: encounter.id,
      patient_id: queue.patient_id,
      recorded_by: actor.id,
      recorded_at: now,
      bps: bpMatch ? Number(bpMatch[1]) : null,
      bpd: bpMatch ? Number(bpMatch[2]) : null,
      pulse: nadi,
      respiration: null,
      temperature: suhu,
      temp_method: suhu ? 'Timpanik' : null,
      oxygen_saturation: spo2,
      weight_kg: weightKg,
      height_cm: heightCm,
      bmi: calculateBmi(weightKg, heightCm),
      notes: 'Dicatat saat penyelesaian pemeriksaan Rawat Jalan.',
    });
  }

  // Record SOAP note (OpenEMR sync!)
  db.soap_notes.push({
    id: nextId(db, 'soap_notes'),
    encounter_id: encounter.id,
    provider_id: actor.id,
    subjective: keluhan,
    objective: bpMatch
      ? `TD ${bpMatch[1]}/${bpMatch[2]} mmHg${nadi ? `, Nadi ${nadi}/mnt` : ''}${suhu ? `, Suhu ${suhu}°C` : ''}${spo2 ? `, SpO2 ${spo2}%` : ''}`
      : 'Pemeriksaan fisik rawat jalan terstandar.',
    assessment: `${namaDiagnosis} (${kodeIcd})`,
    plan: tindakanMedis ?? 'Terapi farmakologis sesuai resep & edukasi rawat jalan.',
    icd10_code: kodeIcd,
    created_at: now,
  });

  // Record medical problem issue (OpenEMR sync!)
  db.patient_issues.push({
    id: nextId(db, 'patient_issues'),
    patient_id: queue.patient_id,
    encounter_id: encounter.id,
    type: 'medical_problem',
    title: namaDiagnosis,
    diagnosis_code: kodeIcd,
    begdate: getTodayIsoDate(),
    enddate: null,
    severity: 'mild',
    reaction: null,
    comments: keluhan,
    is_active: true,
    created_at: now,
  });

  // Prescriptions if provided
  const resepList = Array.isArray(body.resep) ? body.resep : [];
  for (const rs of resepList) {
    const med = db.medications.find((m) => m.id === Number(rs.id_medication));
    if (!med) continue;
    db.prescriptions.push({
      id: nextId(db, 'prescriptions'),
      encounter_id: encounter.id,
      patient_id: queue.patient_id,
      provider_id: actor.id,
      drug_name: med.nama_obat,
      dosage: String(rs.dosis || med.kekuatan_obat),
      form: med.bentuk_obat,
      route: 'Oral',
      frequency: String(rs.frekuensi || '3 kali sehari'),
      quantity: Math.max(1, Number(rs.jumlah) || 10),
      refills: 0,
      instructions: 'Sesudah makan sesuai anjuran dokter.',
      start_date: getTodayIsoDate(),
      created_at: now,
    });
  }

  // Fee sheet service line item
  const deptService =
    db.medical_services.find((s) => s.category === 'consultation' && s.is_active) ??
    db.medical_services[0];
  if (deptService) {
    db.encounter_services.push({
      id: nextId(db, 'encounter_services'),
      encounter_id: encounter.id,
      medical_service_id: deptService.id,
      provider_id: actor.id,
      quantity: 1,
      unit_price: tarif,
      discount: 0,
      total_price: tarif,
      clinical_notes: tindakanMedis ?? `Pemeriksaan ${kodeIcd} - ${namaDiagnosis}`,
      billing_status: 'unbilled',
      created_at: now,
    });
  }

  encounter.status = 'closed';
  encounter.waktu_selesai = now;
  queue.status = 'completed';
  queue.completed_at = now;
  if (queue.pendaftaran_id) {
    const pend = db.pendaftarans.find((p) => p.id === queue.pendaftaran_id);
    if (pend) pend.status_pendaftaran = 'selesai';
  }
  db.riwayat_antrians.push({
    id: nextId(db, 'riwayat_antrians'),
    queue_id: queue.id,
    status: 'completed',
    waktu_perubahan: now,
    diubah_oleh: actor.id,
    actor_name: actor.name,
  });

  recordAudit(db, {
    user: actor,
    patientId: queue.patient_id,
    encounterId: encounter.id,
    table: 'condition_record',
    recordId: kodeIcd,
    activity: 'CREATE',
    after: { icd10: kodeIcd, tarif },
    note: 'Pemeriksaan rawat jalan selesai & diteruskan ke Rekam Medis',
  });

  saveDb(db);
  res.status(201).json({
    message: 'Pemeriksaan tersimpan ke Rekam Medis OpenEMR & tagihan diteruskan.',
    data: enrichQueue(db, queue),
  });
});

// ---------- 3. Kamar/Bed & Rawat Inap + CPPT (Tree 3) ----------
medicalServicesRouter.get('/kamar-bed', (req, res) => {
  const db = getDb();
  const statusFilter = typeof req.query.status === 'string' && req.query.status.trim()
    ? req.query.status.trim()
    : null;
  const { beds, bor, alos } = buildBedList(db);
  const filtered = statusFilter ? beds.filter((b) => b.status === statusFilter) : beds;
  res.json({ data: { bor, alos, bed: filtered } });
});

medicalServicesRouter.patch('/kamar-bed/:id/status', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  if (!hasModuleAccess(actor, 'rawat_inap')) {
    res.status(403).json({ message: 'Anda tidak memiliki izin akses modul Rawat Inap & Bed.' });
    return;
  }

  const idLoc = Number(req.params.id);
  const nextStatus = String(req.body?.status_bed ?? '') as BedStatus;
  if (!['Kosong', 'Pemeliharaan'].includes(nextStatus)) {
    res.status(422).json({
      message: 'Status kamar/bed hanya dapat diubah manual ke Kosong atau Pemeliharaan.',
    });
    return;
  }

  const { beds } = buildBedList(db);
  const bed = beds.find((b) => b.id_location === idLoc);
  if (!bed) {
    res.status(404).json({ message: 'Bed tidak ditemukan.' });
    return;
  }

  if (!canTransitionBedStatus(bed.status, nextStatus)) {
    recordAudit(db, {
      user: actor,
      table: 'lm_bed_status',
      recordId: idLoc,
      activity: 'REJECTED',
      before: { status: bed.status },
      after: { status: nextStatus },
      note: 'Transisi bed ditolak',
    });
    saveDb(db);
    res.status(422).json({
      message: `Transisi ${bed.status} -> ${nextStatus} tidak diizinkan (ST-1).`,
    });
    return;
  }

  const existing = db.bed_statuses.find((b) => b.id_location === idLoc);
  if (existing) {
    existing.status_bed = nextStatus;
    existing.updated_at = timestamp();
  } else {
    db.bed_statuses.push({ id_location: idLoc, status_bed: nextStatus, updated_at: timestamp() });
  }

  recordAudit(db, {
    user: actor,
    table: 'lm_bed_status',
    recordId: idLoc,
    activity: 'UPDATE',
    before: { status: bed.status },
    after: { status: nextStatus },
    note: `Status bed ${bed.nama} diubah ke ${nextStatus}`,
  });

  saveDb(db);
  res.json({ message: `Status kamar ${bed.nama} diperbarui menjadi ${nextStatus}.` });
});

medicalServicesRouter.get('/rawat-inap', (req, res) => {
  const db = getDb();
  const aktifOnly = req.query.aktif === '1' || req.query.aktif === 'true';
  let rows = db.rawat_inaps
    .slice()
    .sort((a, b) => b.tanggal_masuk.localeCompare(a.tanggal_masuk))
    .map((r) => {
      const p = db.patients.find((item) => item.id === r.patient_id);
      const loc = db.locations.find((l) => l.id === r.location_id);
      const cppt = db.cppt_entries
        .filter((c) => c.encounter_id === r.encounter_id)
        .sort((a, b) => b.waktu_catat.localeCompare(a.waktu_catat));
      return {
        ...r,
        bed_nama: loc?.nama_lokasi ?? 'Bed',
        patient: p
          ? {
              id: p.id,
              mrn: p.mrn,
              first_name: p.first_name,
              last_name: p.last_name,
              dob: p.dob,
              gender: p.gender,
            }
          : undefined,
        cppt,
      };
    });
  if (aktifOnly) rows = rows.filter((r) => r.tanggal_keluar === null);
  res.json({ data: rows });
});

medicalServicesRouter.post('/rawat-inap/admisi', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  if (!hasModuleAccess(actor, 'rawat_inap')) {
    res.status(403).json({ message: 'Anda tidak memiliki izin akses modul Rawat Inap.' });
    return;
  }

  const idLocation = Number(req.body?.id_location);
  const patientId = Number(req.body?.id_pasien);
  const diagnosisMasuk = String(req.body?.diagnosis_masuk ?? '').trim();

  if (!db.patients.some((p) => p.id === patientId) || !diagnosisMasuk) {
    res.status(422).json({ message: 'Pasien dan diagnosis masuk wajib diisi.' });
    return;
  }

  const { beds } = buildBedList(db);
  const bed = beds.find((b) => b.id_location === idLocation);
  if (!bed) {
    res.status(422).json({ message: 'Bed tidak ditemukan.' });
    return;
  }
  if (bed.status !== 'Kosong') {
    recordAudit(db, {
      user: actor,
      patientId,
      table: 'lm_bed_status',
      recordId: idLocation,
      activity: 'REJECTED',
      before: { status: bed.status },
      note: 'Admisi ditolak karena bed tidak Kosong',
    });
    saveDb(db);
    res.status(409).json({
      message: `Bed ${bed.nama} tidak tersedia (status saat ini: ${bed.status}).`,
    });
    return;
  }

  if (db.rawat_inaps.some((r) => r.patient_id === patientId && r.tanggal_keluar === null)) {
    res.status(422).json({ message: 'Pasien ini masih aktif dirawat di bed lain.' });
    return;
  }

  const now = timestamp();
  const compact = now.replace(/[-:TZ.]/g, '').slice(0, 14);
  const encounterId = nextId(db, 'encounters');
  db.encounters.push({
    id: encounterId,
    encounter_number: `ENC-${compact}-${randomCode(3)}`,
    patient_id: patientId,
    queue_id: null,
    department_id: 1,
    provider_id: actor.id,
    location_id: idLocation,
    jenis_encounter: 'Rawat Inap',
    encounter_date: now,
    onset_date: getTodayIsoDate(),
    reason: diagnosisMasuk,
    sensitivity: 'normal',
    status: 'open',
    waktu_selesai: null,
    created_at: now,
  });

  const admisi = {
    id: nextId(db, 'rawat_inaps'),
    encounter_id: encounterId,
    patient_id: patientId,
    location_id: idLocation,
    tanggal_masuk: now,
    tanggal_keluar: null,
    diagnosis_masuk: diagnosisMasuk,
    status_rawat_inap: 'Dirawat' as const,
  };
  db.rawat_inaps.push(admisi);

  const bs = db.bed_statuses.find((b) => b.id_location === idLocation);
  if (bs) {
    bs.status_bed = 'Terisi';
    bs.updated_at = now;
  } else {
    db.bed_statuses.push({ id_location: idLocation, status_bed: 'Terisi', updated_at: now });
  }

  recordAudit(db, {
    user: actor,
    patientId,
    encounterId,
    table: 'layanan_rawat_inap',
    recordId: admisi.id,
    activity: 'CREATE',
    after: { bed: bed.nama, diagnosis: diagnosisMasuk },
    note: `Admisi rawat inap ke ${bed.nama}`,
  });

  saveDb(db);
  res.status(201).json({
    message: `Admisi rawat inap berhasil. Bed ${bed.nama} sekarang berstatus Terisi.`,
    data: admisi,
  });
});

medicalServicesRouter.patch('/rawat-inap/:id/rencana-pulang', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const adm = db.rawat_inaps.find((r) => r.id === id);
  if (!adm) {
    res.status(404).json({ message: 'Data rawat inap tidak ditemukan.' });
    return;
  }
  if (adm.status_rawat_inap !== 'Dirawat') {
    res.status(422).json({ message: 'Hanya pasien berstatus Dirawat yang dapat diberi rencana pulang.' });
    return;
  }
  adm.status_rawat_inap = 'Rencana Pulang';
  recordAudit(db, {
    user: actor,
    patientId: adm.patient_id,
    encounterId: adm.encounter_id,
    table: 'layanan_rawat_inap',
    recordId: adm.id,
    activity: 'UPDATE',
    before: { status: 'Dirawat' },
    after: { status: 'Rencana Pulang' },
  });
  saveDb(db);
  res.json({ message: 'Status diubah menjadi Rencana Pulang.', data: adm });
});

medicalServicesRouter.patch('/rawat-inap/:id/pulang', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  if (!req.body?.konfirmasi) {
    res.status(422).json({ message: 'Konfirmasi discharge wajib dicentang.' });
    return;
  }
  const adm = db.rawat_inaps.find((r) => r.id === id);
  if (!adm) {
    res.status(404).json({ message: 'Data rawat inap tidak ditemukan.' });
    return;
  }
  if (adm.tanggal_keluar || adm.status_rawat_inap === 'Selesai / Pulang') {
    res.status(422).json({ message: 'Pasien pada sesi rawat inap ini sudah dipulangkan.' });
    return;
  }

  const now = timestamp();
  adm.tanggal_keluar = now;
  adm.status_rawat_inap = 'Selesai / Pulang';

  const enc = db.encounters.find((e) => e.id === adm.encounter_id);
  if (enc) {
    enc.status = 'closed';
    enc.waktu_selesai = now;
  }

  const bs = db.bed_statuses.find((b) => b.id_location === adm.location_id);
  if (bs) {
    bs.status_bed = 'Dibersihkan';
    bs.updated_at = now;
  }

  const nights = Math.max(
    1,
    Math.ceil((Date.now() - new Date(adm.tanggal_masuk).getTime()) / 86_400_000),
  );
  const svc = db.medical_services[0];
  if (svc) {
    const loc = db.locations.find((l) => l.id === adm.location_id);
    db.encounter_services.push({
      id: nextId(db, 'encounter_services'),
      encounter_id: adm.encounter_id,
      medical_service_id: svc.id,
      provider_id: actor.id,
      quantity: nights,
      unit_price: 300000,
      discount: 0,
      total_price: nights * 300000,
      clinical_notes: `Rawat inap ${loc?.nama_lokasi ?? 'Bed'} × ${nights} malam`,
      billing_status: 'unbilled',
      created_at: now,
    });
  }

  recordAudit(db, {
    user: actor,
    patientId: adm.patient_id,
    encounterId: adm.encounter_id,
    table: 'layanan_rawat_inap',
    recordId: adm.id,
    activity: 'UPDATE',
    after: { status: 'Selesai / Pulang', malam: nights },
    note: 'Discharge rawat inap selesai; bed berstatus Dibersihkan',
  });

  saveDb(db);
  res.json({
    message: `Pasien berhasil dipulangkan (${nights} malam) dan bed berubah menjadi Dibersihkan.`,
    data: adm,
  });
});

medicalServicesRouter.patch('/rawat-inap/:id/mutasi', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const targetLocId = Number(req.body?.id_location_tujuan);
  const adm = db.rawat_inaps.find((r) => r.id === id);
  if (!adm) {
    res.status(404).json({ message: 'Data rawat inap tidak ditemukan.' });
    return;
  }
  if (adm.tanggal_keluar) {
    res.status(422).json({ message: 'Pasien sudah dipulangkan.' });
    return;
  }
  const { beds } = buildBedList(db);
  const targetBed = beds.find((b) => b.id_location === targetLocId);
  if (!targetBed) {
    res.status(422).json({ message: 'Bed tujuan tidak ditemukan.' });
    return;
  }
  if (targetBed.status !== 'Kosong') {
    res.status(422).json({ message: 'Bed tujuan harus berstatus Kosong.' });
    return;
  }

  const oldLocId = adm.location_id;
  const now = timestamp();
  adm.location_id = targetLocId;
  const enc = db.encounters.find((e) => e.id === adm.encounter_id);
  if (enc) enc.location_id = targetLocId;

  const oldBs = db.bed_statuses.find((b) => b.id_location === oldLocId);
  if (oldBs) {
    oldBs.status_bed = 'Dibersihkan';
    oldBs.updated_at = now;
  }
  const newBs = db.bed_statuses.find((b) => b.id_location === targetLocId);
  if (newBs) {
    newBs.status_bed = 'Terisi';
    newBs.updated_at = now;
  } else {
    db.bed_statuses.push({ id_location: targetLocId, status_bed: 'Terisi', updated_at: now });
  }

  recordAudit(db, {
    user: actor,
    patientId: adm.patient_id,
    encounterId: adm.encounter_id,
    table: 'layanan_rawat_inap',
    recordId: adm.id,
    activity: 'UPDATE',
    before: { bed: oldLocId },
    after: { bed: targetLocId },
    note: `Mutasi kamar ke ${targetBed.nama}`,
  });

  saveDb(db);
  res.json({ message: `Pasien dipindahkan ke ${targetBed.nama}.`, data: adm });
});

medicalServicesRouter.post('/rawat-inap/:id/cppt', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const adm = db.rawat_inaps.find((r) => r.id === id);
  if (!adm) {
    res.status(404).json({ message: 'Data rawat inap tidak ditemukan.' });
    return;
  }
  if (adm.tanggal_keluar) {
    res.status(422).json({ message: 'Tidak dapat menambahkan CPPT karena pasien sudah pulang.' });
    return;
  }

  const body = req.body ?? {};
  const subjektif = String(body.subjektif ?? '').trim();
  const objektif = String(body.objektif ?? '').trim();
  const asesmen = String(body.asesmen ?? '').trim();
  const perencanaan = String(body.perencanaan ?? '').trim();
  const instruksi = body.instruksi ? String(body.instruksi).trim() : null;

  if (!subjektif || !objektif || !asesmen || !perencanaan) {
    res.status(422).json({ message: 'Subjektif, Objektif, Asesmen, dan Perencanaan wajib diisi.' });
    return;
  }

  const now = timestamp();
  const entry = {
    id: nextId(db, 'cppt_entries'),
    inpatient_id: adm.id,
    encounter_id: adm.encounter_id,
    practitioner_id: actor.id,
    waktu_catat: now,
    penulis: actor.name,
    subjektif,
    objektif,
    asesmen,
    perencanaan,
    instruksi,
  };
  db.cppt_entries.unshift(entry);

  // Also sync to OpenEMR soap_notes for Tree 1 unified medical record
  db.soap_notes.push({
    id: nextId(db, 'soap_notes'),
    encounter_id: adm.encounter_id,
    provider_id: actor.id,
    subjective: subjektif,
    objective: objektif,
    assessment: asesmen,
    plan: `${perencanaan}${instruksi ? `\nInstruksi: ${instruksi}` : ''}`,
    icd10_code: null,
    created_at: now,
  });

  recordAudit(db, {
    user: actor,
    patientId: adm.patient_id,
    encounterId: adm.encounter_id,
    table: 'cppt_entri',
    recordId: entry.id,
    activity: 'CREATE',
    note: 'Catatan CPPT (SOAP) append-only ditambahkan',
  });

  saveDb(db);
  res.status(201).json({ message: 'Catatan CPPT (SOAP) berhasil ditambahkan.', data: entry });
});

// ---------- 4. Ruang Operasi (Tree 3: Cek Bentrok, Checklist Wajib, State Machine) ----------
function findSurgeryConflict(
  db: ReturnType<typeof getDb>,
  locationId: number,
  surgeonId: number,
  startIso: string,
  endIso: string,
  excludeId?: number,
) {
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  return db.ruang_operasis.find((op) => {
    if (excludeId && op.id === excludeId) return false;
    if (op.status_operasi === 'Selesai' || op.status_operasi === 'Dibatalkan') return false;
    if (op.location_id !== locationId && op.dokter_bedah_id !== surgeonId) return false;
    return intervalsOverlap(startMs, endMs, Date.parse(op.waktu_mulai), Date.parse(op.waktu_selesai));
  });
}

medicalServicesRouter.get('/ruang-operasi', (req, res) => {
  const db = getDb();
  const statusFilter = typeof req.query.status_operasi === 'string' && req.query.status_operasi.trim()
    ? req.query.status_operasi.trim()
    : null;

  let rows = db.ruang_operasis
    .slice()
    .sort((a, b) => b.waktu_mulai.localeCompare(a.waktu_mulai))
    .map((o) => {
      const loc = db.locations.find((l) => l.id === o.location_id);
      const pat = db.patients.find((p) => p.id === o.patient_id);
      const bedah = db.users.find((u) => u.id === o.dokter_bedah_id);
      const anestesi = o.dokter_anestesi_id
        ? db.users.find((u) => u.id === o.dokter_anestesi_id)
        : null;
      return {
        ...o,
        ruang: loc?.nama_lokasi ?? 'OK',
        pasien_nama: pat ? `${pat.first_name} ${pat.last_name}` : 'Pasien',
        pasien_rm: pat?.mrn ?? '—',
        dokter_bedah_nama: bedah?.name ?? 'Dokter Bedah',
        dokter_anestesi_nama: anestesi?.name ?? null,
      };
    });

  if (statusFilter) rows = rows.filter((r) => r.status_operasi === statusFilter);
  res.json({ data: rows });
});

medicalServicesRouter.post('/ruang-operasi', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  if (!hasModuleAccess(actor, 'ruang_operasi')) {
    res.status(403).json({ message: 'Anda tidak memiliki izin akses modul Ruang Operasi.' });
    return;
  }

  const body = req.body ?? {};
  const patientId = Number(body.id_pasien);
  const locationId = Number(body.id_location);
  const surgeonId = Number(body.dokter_bedah);
  const anesthetistId = body.dokter_anestesi ? Number(body.dokter_anestesi) : null;
  const startIso = String(body.waktu_mulai ?? '').trim();
  const endIso = String(body.waktu_selesai ?? '').trim();
  const jenisOperasi = String(body.jenis_operasi ?? '').trim();

  if (!db.patients.some((p) => p.id === patientId) || !locationId || !surgeonId || !jenisOperasi) {
    res.status(422).json({ message: 'Pasien, ruang operasi, dokter bedah, dan jenis operasi wajib diisi.' });
    return;
  }
  if (!startIso || !endIso || Date.parse(endIso) <= Date.parse(startIso)) {
    res.status(422).json({ message: 'Waktu selesai harus setelah waktu mulai.' });
    return;
  }

  const conflict = findSurgeryConflict(db, locationId, surgeonId, startIso, endIso);
  if (conflict) {
    recordAudit(db, {
      user: actor,
      patientId,
      table: 'layanan_ruang_operasi',
      recordId: conflict.id,
      activity: 'REJECTED',
      note: 'Penjadwalan operasi ditolak karena bentrok ruang atau dokter',
    });
    saveDb(db);
    res.status(409).json({
      message: `Bentrok dengan jadwal ${conflict.waktu_mulai.slice(11, 16)}–${conflict.waktu_selesai.slice(11, 16)} (ruang atau dokter yang sama).`,
    });
    return;
  }

  const now = timestamp();
  const compact = now.replace(/[-:TZ.]/g, '').slice(0, 14);
  let enc = db.encounters.find((e) => e.patient_id === patientId && e.status === 'open');
  if (!enc) {
    enc = {
      id: nextId(db, 'encounters'),
      encounter_number: `ENC-${compact}-${randomCode(3)}`,
      patient_id: patientId,
      queue_id: null,
      department_id: 1,
      provider_id: surgeonId,
      location_id: locationId,
      jenis_encounter: 'Operasi',
      encounter_date: now,
      onset_date: getTodayIsoDate(),
      reason: jenisOperasi,
      sensitivity: 'normal',
      status: 'open',
      waktu_selesai: null,
      created_at: now,
    };
    db.encounters.push(enc);
  }

  const op = {
    id: nextId(db, 'ruang_operasis'),
    encounter_id: enc.id,
    patient_id: patientId,
    location_id: locationId,
    dokter_bedah_id: surgeonId,
    dokter_anestesi_id: anesthetistId,
    waktu_mulai: startIso,
    waktu_selesai: endIso,
    jenis_operasi: jenisOperasi,
    status_operasi: 'Terjadwal' as const,
    catatan: null,
    surgical_safety_verified: false,
    verified_by: null,
    verified_at: null,
  };
  db.ruang_operasis.push(op);

  recordAudit(db, {
    user: actor,
    patientId,
    encounterId: enc.id,
    table: 'layanan_ruang_operasi',
    recordId: op.id,
    activity: 'CREATE',
    after: { ruang: locationId, mulai: startIso, jenis: jenisOperasi },
    note: `Jadwal operasi ${jenisOperasi} dibuat`,
  });

  saveDb(db);
  res.status(201).json({ message: 'Jadwal operasi berhasil dibuat.', data: op });
});

medicalServicesRouter.patch('/ruang-operasi/:id/checklist', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  if (!hasModuleAccess(actor, 'validasi_operasi')) {
    recordAudit(db, {
      user: actor,
      table: 'layanan_ruang_operasi',
      activity: 'ACCESS_DENIED',
      note: 'Validasi checklist operasi ditolak (403)',
    });
    saveDb(db);
    res.status(403).json({ message: 'Anda tidak memiliki izin validasi tindakan operasi.' });
    return;
  }

  const id = Number(req.params.id);
  const op = db.ruang_operasis.find((o) => o.id === id);
  if (!op) {
    res.status(404).json({ message: 'Jadwal operasi tidak ditemukan.' });
    return;
  }
  if (op.status_operasi !== 'Terjadwal') {
    res.status(422).json({ message: 'Checklist hanya dapat diubah sebelum operasi dimulai.' });
    return;
  }

  const verified = Boolean(req.body?.verified);
  const before = op.surgical_safety_verified;
  op.surgical_safety_verified = verified;
  op.verified_by = verified ? actor.id : null;
  op.verified_at = verified ? timestamp() : null;

  recordAudit(db, {
    user: actor,
    patientId: op.patient_id,
    encounterId: op.encounter_id,
    table: 'lm_surgical_checklist',
    recordId: op.id,
    activity: 'VALIDATE',
    before: { verified: before },
    after: { verified },
    note: verified ? 'Surgical Safety Checklist terverifikasi' : 'Checklist dibatalkan',
  });

  saveDb(db);
  res.json({ message: 'Surgical Safety Checklist diperbarui.', data: op });
});

medicalServicesRouter.patch('/ruang-operasi/:id/status', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  if (!hasModuleAccess(actor, 'validasi_operasi')) {
    res.status(403).json({ message: 'Anda tidak memiliki izin validasi status operasi.' });
    return;
  }

  const id = Number(req.params.id);
  const op = db.ruang_operasis.find((o) => o.id === id);
  if (!op) {
    res.status(404).json({ message: 'Jadwal operasi tidak ditemukan.' });
    return;
  }

  const nextStatus = String(req.body?.status_operasi ?? '') as SurgeryStatus;
  if (!canTransitionSurgeryStatus(op.status_operasi, nextStatus)) {
    recordAudit(db, {
      user: actor,
      patientId: op.patient_id,
      table: 'layanan_ruang_operasi',
      recordId: op.id,
      activity: 'REJECTED',
      before: { status: op.status_operasi },
      after: { status: nextStatus },
      note: 'Transisi status operasi ditolak',
    });
    saveDb(db);
    res.status(422).json({
      message: `Transisi ${op.status_operasi} -> ${nextStatus} tidak diizinkan.`,
    });
    return;
  }

  if (nextStatus === 'Berlangsung' && !op.surgical_safety_verified) {
    res.status(422).json({
      message: 'Surgical Safety Checklist wajib diverifikasi sebelum operasi dimulai.',
    });
    return;
  }
  if (nextStatus === 'Selesai') {
    const laporan = String(req.body?.laporan_operasi ?? '').trim();
    if (!laporan) {
      res.status(422).json({ message: 'Laporan operasi wajib diisi.' });
      return;
    }
    op.catatan = `LAPORAN OPERASI: ${laporan}`;
    op.waktu_selesai = timestamp();
    // Sync surgery history into OpenEMR patient_issues
    db.patient_issues.push({
      id: nextId(db, 'patient_issues'),
      patient_id: op.patient_id,
      encounter_id: op.encounter_id,
      type: 'surgery',
      title: op.jenis_operasi,
      diagnosis_code: null,
      begdate: getTodayIsoDate(),
      enddate: getTodayIsoDate(),
      severity: null,
      reaction: null,
      comments: laporan,
      is_active: true,
      created_at: timestamp(),
    });
  }
  if (nextStatus === 'Dibatalkan') {
    const alasan = String(req.body?.alasan ?? '').trim();
    if (alasan.length < 5) {
      res.status(422).json({ message: 'Alasan pembatalan wajib diisi minimal 5 karakter.' });
      return;
    }
    op.catatan = `DIBATALKAN: ${alasan}`;
  }

  const prev = op.status_operasi;
  op.status_operasi = nextStatus;

  recordAudit(db, {
    user: actor,
    patientId: op.patient_id,
    encounterId: op.encounter_id,
    table: 'layanan_ruang_operasi',
    recordId: op.id,
    activity: 'UPDATE',
    before: { status: prev },
    after: { status: nextStatus },
  });

  saveDb(db);
  res.json({ message: `Status operasi diperbarui menjadi ${nextStatus}.`, data: op });
});

// ---------- 5. Hak Akses & Audit Log (Tree 3) ----------
const ALL_PERMISSIONS: Array<{ key: ModulePermissionKey; label: string; group: string }> = [
  { key: 'antrian.lihat', label: 'Lihat Antrean & Dashboard', group: 'Antrean & Resepsionis' },
  { key: 'antrian.kelola', label: 'Kelola Antrean (Panggil/Lewati/Batal)', group: 'Antrean & Resepsionis' },
  { key: 'pendaftaran.validasi', label: 'Check-In & Validasi Pendaftaran', group: 'Antrean & Resepsionis' },
  { key: 'pasien.lihat', label: 'Lihat Data Pasien', group: 'Antrean & Resepsionis' },
  { key: 'pasien.kelola', label: 'Tambah/Ubah Data Pasien', group: 'Antrean & Resepsionis' },
  { key: 'jadwal.lihat', label: 'Lihat Jadwal Dokter & Slot', group: 'Antrean & Resepsionis' },
  { key: 'igd', label: 'Akses IGD & Triase', group: 'Pelayanan Medis' },
  { key: 'rawat_jalan', label: 'Akses Rawat Jalan', group: 'Pelayanan Medis' },
  { key: 'rawat_inap', label: 'Akses Rawat Inap & Bed', group: 'Pelayanan Medis' },
  { key: 'ruang_operasi', label: 'Akses Ruang Operasi', group: 'Pelayanan Medis' },
  { key: 'validasi_operasi', label: 'Validasi Checklist & Status Operasi', group: 'Pelayanan Medis' },
];

medicalServicesRouter.get('/hak-akses', (_req, res) => {
  const db = getDb();
  res.json({
    data: {
      pegawai: db.users.map((u) => ({
        ...u,
        manager: u.role === 'manager' || u.jabatan.toLowerCase().includes('manager'),
      })),
      permissions_catalog: ALL_PERMISSIONS,
    },
  });
});

medicalServicesRouter.put('/hak-akses/:id', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  if (!hasModuleAccess(actor, 'manager') && actor.role !== 'manager') {
    res.status(403).json({ message: 'Pengelolaan hak akses hanya diizinkan untuk Manager.' });
    return;
  }

  const targetId = Number(req.params.id);
  if (targetId === actor.id) {
    res.status(422).json({ message: 'Hak akses Anda sendiri tidak dapat diubah.' });
    return;
  }
  const target = db.users.find((u) => u.id === targetId);
  if (!target) {
    res.status(404).json({ message: 'Pegawai tidak ditemukan.' });
    return;
  }
  if (target.role === 'manager' || target.jabatan.toLowerCase().includes('manager')) {
    res.status(422).json({ message: 'Manager otomatis memiliki seluruh izin modul.' });
    return;
  }

  const incoming = Array.isArray(req.body?.permissions) ? req.body.permissions : [];
  const validKeys = new Set(ALL_PERMISSIONS.map((p) => p.key));
  const nextPerms = incoming.filter((k: string): k is ModulePermissionKey => validKeys.has(k as ModulePermissionKey));
  const before = target.permissions;
  target.permissions = nextPerms;

  recordAudit(db, {
    user: actor,
    table: 'custom_access_permissions',
    recordId: target.id,
    activity: 'UPDATE',
    before,
    after: nextPerms,
    note: `Hak akses ${target.name} diperbarui oleh Manager`,
  });

  saveDb(db);
  res.json({ message: `Hak akses ${target.name} berhasil diperbarui.`, data: target });
});

medicalServicesRouter.get('/audit-log', (req, res) => {
  const db = getDb();
  const activity = typeof req.query.aktivitas === 'string' && req.query.aktivitas.trim()
    ? req.query.aktivitas.trim()
    : null;
  const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 50));
  let rows = db.audit_logs;
  if (activity) rows = rows.filter((l) => l.jenis_aktivitas === activity);
  res.json({ data: rows.slice(0, limit) });
});
