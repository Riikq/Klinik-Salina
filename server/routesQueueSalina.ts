import { Router } from 'express';
import { getDb, getTodayIsoDate, nextId, saveDb, timestamp } from './db';
import {
  createNextRegistrationCode,
  enrichQueue,
  ensureTodayHasFutureSlots,
  formatPatientSafeProfile,
  generateNextMrn,
  getActorUser,
  recordAudit,
} from './helpers';
import { formatQueueCode, sortQueueEntries } from '../src/lib/clinicMath';
import { canTransitionQueueStatus, normalizeIndonesianPhone } from '../src/lib/clinicRules';
import type { QueueEntry, QueueStatus, RegistrationRecord } from '../src/types/clinic';

export const salinaQueueRouter = Router();

// ---------- Tree 2: Layanan, Tanggal, Dokter, Slot (4-step Online Registration) ----------
salinaQueueRouter.get('/layanan', (_req, res) => {
  const db = getDb();
  ensureTodayHasFutureSlots(db);
  const today = getTodayIsoDate();

  const data = db.departments
    .filter((d) => d.is_active)
    .map((dept) => {
      const todaySchedules = db.schedules.filter(
        (s) => s.department_id === dept.id && s.status === 'active' && s.tanggal === today,
      );
      const start = todaySchedules.map((s) => s.waktu_mulai).sort()[0] ?? null;
      const end = todaySchedules.map((s) => s.waktu_selesai).sort().slice(-1)[0] ?? null;
      return {
        id: dept.id,
        nama: dept.name,
        kode_antrian: dept.code,
        deskripsi: dept.description ?? 'Layanan poliklinik rawat jalan.',
        jam_hari_ini: start && end ? { mulai: start, selesai: end } : null,
      };
    });

  res.json({ data });
});

salinaQueueRouter.get('/layanan/:id/tanggal', (req, res) => {
  const db = getDb();
  ensureTodayHasFutureSlots(db);
  const deptId = Number(req.params.id);
  const days = Math.min(14, Math.max(1, Number(req.query.hari) || 7));
  const now = new Date();
  const list = [];

  for (let i = 0; i < days; i += 1) {
    const dt = new Date(Date.now() + i * 86_400_000);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    const tanggal = `${y}-${m}-${day}`;
    const scheds = db.schedules.filter(
      (s) => s.department_id === deptId && s.tanggal === tanggal && s.status === 'active',
    );
    const available = scheds.some((sched) =>
      db.slots.some(
        (sl) =>
          sl.schedule_id === sched.id &&
          sl.status === 'free' &&
          new Date(sl.waktu_selesai).getTime() > now.getTime(),
      ),
    );
    const dayName = dt.toLocaleDateString('id-ID', { weekday: 'short' });
    list.push({
      tanggal,
      hari: dayName,
      label: i === 0 ? 'Hari ini' : available ? 'Tersedia' : 'Penuh',
      tersedia: available,
    });
  }

  res.json({ data: list });
});

salinaQueueRouter.get('/layanan/:id/dokter', (req, res) => {
  const db = getDb();
  ensureTodayHasFutureSlots(db);
  const deptId = Number(req.params.id);
  const tanggal =
    typeof req.query.tanggal === 'string' && req.query.tanggal.trim()
      ? req.query.tanggal.trim()
      : getTodayIsoDate();
  const nowMs = Date.now();

  const scheds = db.schedules
    .filter((s) => s.department_id === deptId && s.tanggal === tanggal && s.status === 'active')
    .sort((a, b) => a.waktu_mulai.localeCompare(b.waktu_mulai));

  const data = scheds.map((s) => {
    const doc = db.users.find((u) => u.id === s.doctor_id);
    const loc = db.locations.find((l) => l.id === s.location_id);
    const freeCount = db.slots.filter(
      (sl) =>
        sl.schedule_id === s.id &&
        sl.status === 'free' &&
        new Date(sl.waktu_selesai).getTime() > nowMs,
    ).length;

    return {
      id_jadwal: s.id,
      dokter: {
        id: doc?.id ?? s.doctor_id,
        nama: doc?.name ?? 'Dokter Klinik',
        spesialisasi: doc?.specialization ?? 'Umum',
      },
      lokasi: loc?.nama_lokasi ?? 'Ruang Poli',
      tanggal: s.tanggal,
      jam_praktik: { mulai: s.waktu_mulai, selesai: s.waktu_selesai },
      jumlah_slot_tersedia: freeCount,
      tersedia: freeCount > 0,
    };
  });

  res.json({ data });
});

salinaQueueRouter.get('/jadwal/:id/slot', (req, res) => {
  const db = getDb();
  const schedId = Number(req.params.id);
  const sched = db.schedules.find((s) => s.id === schedId);
  if (!sched) {
    res.status(404).json({ message: 'Jadwal tidak ditemukan.' });
    return;
  }

  const nowMs = Date.now();
  const schedSlots = db.slots
    .filter((sl) => sl.schedule_id === schedId)
    .sort((a, b) => a.waktu_mulai.localeCompare(b.waktu_mulai))
    .map((sl) => {
      const passed = new Date(sl.waktu_selesai).getTime() <= nowMs;
      const free = sl.status === 'free' && !passed && sched.status === 'active';
      const bookings = db.pendaftarans
        .filter((p) => p.slot_id === sl.id && p.status_pendaftaran !== 'dibatalkan')
        .map((p) => {
          const pat = db.patients.find((item) => item.id === p.patient_id);
          const q = db.queues.find((item) => item.pendaftaran_id === p.id);
          return `${pat?.first_name ?? 'Pasien'} · ${q?.queue_code ?? p.kode_pendaftaran}`;
        });

      return {
        id_slot: sl.id,
        mulai: sl.waktu_mulai.slice(11, 16),
        selesai: sl.waktu_selesai.slice(11, 16),
        sisa_kuota: free ? 1 : 0,
        bisa_dipilih: free,
        status: sl.status,
        pendaftar: bookings,
        keterangan: passed ? 'Sudah lewat' : sl.status !== 'free' ? 'Sudah terisi' : 'Tersedia',
      };
    });

  res.json({ data: schedSlots });
});

// ---------- Tree 2: Jadwal Dokter (Resepsionis) ----------
salinaQueueRouter.get('/jadwal', (req, res) => {
  const db = getDb();
  ensureTodayHasFutureSlots(db);
  const tanggal =
    typeof req.query.tanggal === 'string' && req.query.tanggal.trim()
      ? req.query.tanggal.trim()
      : getTodayIsoDate();

  const jadwal = db.schedules
    .filter((s) => s.tanggal === tanggal)
    .sort((a, b) => a.waktu_mulai.localeCompare(b.waktu_mulai))
    .map((j) => {
      const doc = db.users.find((u) => u.id === j.doctor_id);
      const dept = db.departments.find((d) => d.id === j.department_id);
      const loc = db.locations.find((l) => l.id === j.location_id);
      const schedSlots = db.slots.filter((sl) => sl.schedule_id === j.id);
      const openSlots = schedSlots.filter((sl) => sl.status !== 'busy-unavailable').length;
      const usedCount = db.pendaftarans.filter(
        (p) => p.schedule_id === j.id && p.status_pendaftaran !== 'dibatalkan',
      ).length;

      return {
        id_jadwal: j.id,
        dokter: doc?.name ?? 'Dokter',
        id_layanan: dept?.id ?? j.department_id,
        layanan: dept?.name ?? 'Poli',
        kode_antrian: dept?.code ?? 'U',
        lokasi: loc?.nama_lokasi ?? 'Ruang Poli',
        jam_praktik: { mulai: j.waktu_mulai, selesai: j.waktu_selesai },
        status: j.status,
        jumlah_slot: schedSlots.length,
        kuota_total: openSlots,
        kuota_terpakai: usedCount,
      };
    });

  res.json({ data: { tanggal, jadwal } });
});

// ---------- Tree 2: Pendaftaran Online & Verifikasi Pasien ----------
salinaQueueRouter.post('/pendaftaran/verifikasi-pasien', (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const rm = String(body.nomor_rekam_medis ?? '').trim().toUpperCase();
  const dob = String(body.tanggal_lahir ?? '').trim();

  if (!rm || !dob) {
    res.status(422).json({ message: 'Nomor rekam medis dan tanggal lahir wajib diisi.' });
    return;
  }

  const patient = db.patients.find(
    (p) => p.mrn.toUpperCase() === rm && p.dob === dob && p.status !== 'inactive',
  );
  if (!patient) {
    res.status(404).json({
      message: 'Data pasien tidak ditemukan. Periksa nomor rekam medis dan tanggal lahir.',
    });
    return;
  }

  res.json({ data: formatPatientSafeProfile(db, patient.id) });
});

salinaQueueRouter.post('/pendaftaran', (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const idSlot = Number(body.id_slot);
  const jenisPendaftaran = body.jenis_pendaftaran === 'pasien_lama' ? 'pasien_lama' : 'pasien_baru';
  const persetujuan = Boolean(body.persetujuan);
  const keluhan = body.keluhan ? String(body.keluhan).trim() : null;
  const pasienInput = (body.pasien ?? {}) as Record<string, unknown>;

  if (!persetujuan) {
    res.status(422).json({
      message: 'Anda harus menyatakan data yang diisi benar dan menyetujui penggunaan data.',
    });
    return;
  }

  const slot = db.slots.find((s) => s.id === idSlot);
  if (!slot) {
    res.status(404).json({ message: 'Slot kunjungan tidak ditemukan.' });
    return;
  }
  const sched = db.schedules.find((s) => s.id === slot.schedule_id);
  if (!sched || sched.status !== 'active') {
    res.status(422).json({ message: 'Jadwal dokter tidak tersedia.' });
    return;
  }
  if (new Date(slot.waktu_selesai).getTime() <= Date.now()) {
    res.status(422).json({ message: 'Jam kunjungan ini sudah lewat. Pilih jam lain.' });
    return;
  }
  if (slot.status !== 'free') {
    res.status(409).json({ message: 'Kuota jam kunjungan ini sudah terisi.' });
    return;
  }

  let patientId: number;
  if (jenisPendaftaran === 'pasien_lama') {
    const rm = String(pasienInput.nomor_rekam_medis ?? '').trim().toUpperCase();
    const dob = String(pasienInput.tanggal_lahir ?? '').trim();
    const existing = db.patients.find((p) => p.mrn.toUpperCase() === rm && p.dob === dob);
    if (!existing) {
      res.status(404).json({
        message: 'Data pasien lama tidak cocok. Periksa nomor rekam medis dan tanggal lahir.',
      });
      return;
    }
    patientId = existing.id;
  } else {
    const nama = String(pasienInput.nama_lengkap ?? '').trim();
    const dob = String(pasienInput.tanggal_lahir ?? '').trim();
    const phone = normalizeIndonesianPhone(String(pasienInput.nomor_telepon ?? ''));
    const alamat = String(pasienInput.alamat ?? '').trim();
    const nik = pasienInput.nik ? String(pasienInput.nik).trim() : null;
    const bpjs = pasienInput.nomor_bpjs ? String(pasienInput.nomor_bpjs).trim() : null;
    const jk = pasienInput.jenis_kelamin === 'perempuan' ? 'female' : 'male';

    if (!nama || !dob || !/^08[0-9]{8,12}$/.test(phone) || !alamat) {
      res.status(422).json({
        message: 'Nama lengkap, tanggal lahir, alamat, dan nomor WhatsApp (08xxxxxxxx) wajib diisi.',
      });
      return;
    }
    if (nik && !/^\d{16}$/.test(nik)) {
      res.status(422).json({ message: 'NIK harus terdiri dari 16 digit angka.' });
      return;
    }
    if (bpjs && !/^\d{13}$/.test(bpjs)) {
      res.status(422).json({ message: 'Nomor BPJS harus terdiri dari 13 digit angka.' });
      return;
    }

    const dup = db.patients.find(
      (p) =>
        (`${p.first_name} ${p.last_name}`.trim().toLowerCase() === nama.toLowerCase() &&
          p.dob === dob &&
          p.phone === phone) ||
        (nik && p.national_id === nik),
    );
    if (dup) {
      res.status(409).json({
        message: 'Data Anda sudah terdaftar di Klinik Salina. Pilih "Pasien lama" dan gunakan nomor rekam medis Anda.',
      });
      return;
    }

    const parts = nama.replace(/\s+/g, ' ').split(' ');
    const firstName = parts[0];
    const lastName = parts.slice(1).join(' ') || '-';
    const now = timestamp();
    patientId = nextId(db, 'patients');
    db.patients.push({
      id: patientId,
      mrn: generateNextMrn(db),
      national_id: nik,
      first_name: firstName,
      last_name: lastName,
      dob,
      gender: jk,
      blood_type: null,
      phone,
      email: pasienInput.email ? String(pasienInput.email).trim() : null,
      address: alamat,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      insurance_provider: bpjs ? 'BPJS Kesehatan' : 'Umum / Tunai',
      insurance_number: bpjs,
      status: 'active',
      created_at: now,
      updated_at: now,
    });
  }

  // Prevent duplicate registration for same patient + department + date
  const duplicateBooking = db.pendaftarans.find((p) => {
    if (p.patient_id !== patientId || p.tanggal_kunjungan !== sched.tanggal || p.status_pendaftaran === 'dibatalkan') {
      return false;
    }
    const existingSched = db.schedules.find((s) => s.id === p.schedule_id);
    return existingSched?.department_id === sched.department_id;
  });
  if (duplicateBooking) {
    res.status(409).json({
      message: `Anda sudah terdaftar di poli ini pada tanggal tersebut (${duplicateBooking.kode_pendaftaran}).`,
    });
    return;
  }

  const dept = db.departments.find((d) => d.id === sched.department_id)!;
  const now = timestamp();
  const nextSeq =
    db.queues
      .filter((q) => q.department_id === dept.id && q.queue_date === sched.tanggal)
      .reduce((max, q) => Math.max(max, q.queue_number), 0) + 1;

  slot.status = 'busy';
  const pendaftaranId = nextId(db, 'pendaftarans');
  const kodePendaftaran = createNextRegistrationCode(db, sched.tanggal);
  const pendaftaran: RegistrationRecord = {
    id: pendaftaranId,
    kode_pendaftaran: kodePendaftaran,
    patient_id: patientId,
    schedule_id: sched.id,
    slot_id: slot.id,
    tanggal_kunjungan: sched.tanggal,
    jenis_pendaftaran: 'online',
    status_pendaftaran: 'menunggu',
    waktu_daftar: now,
    waktu_checkin: null,
    validated_by: null,
    waktu_batal: null,
    alasan_batal: null,
    keluhan,
  };
  db.pendaftarans.push(pendaftaran);

  const queueId = nextId(db, 'queues');
  const queueEntry: QueueEntry = {
    id: queueId,
    patient_id: patientId,
    department_id: dept.id,
    doctor_id: sched.doctor_id,
    pendaftaran_id: pendaftaranId,
    schedule_id: sched.id,
    slot_id: slot.id,
    queue_date: sched.tanggal,
    queue_number: nextSeq,
    queue_code: formatQueueCode(dept.code, nextSeq),
    priority: 'normal',
    status: 'waiting',
    skipped: false,
    visit_reason: keluhan,
    called_at: null,
    completed_at: null,
    created_at: now,
  };
  db.queues.push(queueEntry);

  db.riwayat_antrians.push({
    id: nextId(db, 'riwayat_antrians'),
    queue_id: queueId,
    status: 'waiting',
    waktu_perubahan: now,
    diubah_oleh: 0,
    actor_name: 'Pasien / Sistem',
  });

  saveDb(db);
  res.status(201).json({
    message: `Pendaftaran berhasil. Kode booking ${kodePendaftaran} dan nomor antrean ${queueEntry.queue_code} terbit.`,
    data: enrichQueue(db, queueEntry),
  });
});

// ---------- Tree 2: Resepsionis Check-In / Validasi Pendaftaran ----------
salinaQueueRouter.get('/pendaftaran/cari', (req, res) => {
  const db = getDb();
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const tanggal =
    typeof req.query.tanggal === 'string' && req.query.tanggal.trim()
      ? req.query.tanggal.trim()
      : getTodayIsoDate();

  const matches = db.queues.filter((entry) => {
    if (entry.queue_date !== tanggal) return false;
    const pend = db.pendaftarans.find((p) => p.id === entry.pendaftaran_id);
    const pat = db.patients.find((p) => p.id === entry.patient_id);
    if (!q) return true;
    const qLower = q.toLowerCase();
    return (
      (pend?.kode_pendaftaran.toLowerCase().includes(qLower) ?? false) ||
      entry.queue_code.toLowerCase().includes(qLower) ||
      (pat?.mrn.toLowerCase().includes(qLower) ?? false) ||
      (pat?.national_id?.includes(q) ?? false) ||
      `${pat?.first_name ?? ''} ${pat?.last_name ?? ''}`.toLowerCase().includes(qLower)
    );
  });

  res.json({
    data: matches.map((m) => enrichQueue(db, m)),
    jumlah: matches.length,
  });
});

salinaQueueRouter.post('/pendaftaran/:id/validasi', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const body = req.body ?? {};

  const pendaftaran = db.pendaftarans.find((p) => p.id === id);
  if (!pendaftaran) {
    res.status(404).json({ message: 'Data pendaftaran tidak ditemukan.' });
    return;
  }
  if (!body.identitas_sesuai || !body.kunjungan_sesuai) {
    res.status(422).json({ message: 'Verifikasi identitas dan jadwal kunjungan wajib dicentang.' });
    return;
  }
  if (pendaftaran.status_pendaftaran === 'terdaftar') {
    res.status(409).json({ message: 'Check-in sudah tercatat sebelumnya.' });
    return;
  }
  if (pendaftaran.status_pendaftaran !== 'menunggu') {
    res.status(422).json({
      message: `Pendaftaran berstatus ${pendaftaran.status_pendaftaran} tidak dapat divalidasi.`,
    });
    return;
  }

  const pat = db.patients.find((p) => p.id === pendaftaran.patient_id);
  const hasBpjs = (pat?.insurance_provider ?? '').toLowerCase().includes('bpjs') && Boolean(pat?.insurance_number);
  if (hasBpjs && body.bpjs_aktif === undefined) {
    res.status(422).json({ message: 'Konfirmasi kepesertaan BPJS (bpjs_aktif) wajib diisi.' });
    return;
  }
  if (hasBpjs && body.bpjs_aktif === false) {
    res.status(422).json({
      message: 'Kepesertaan BPJS tidak aktif. Perbarui data pasien atau daftarkan sebagai pasien umum.',
    });
    return;
  }

  pendaftaran.status_pendaftaran = 'terdaftar';
  pendaftaran.waktu_checkin = timestamp();
  pendaftaran.validated_by = actor.id;
  pendaftaran.bpjs_verified = hasBpjs ? Boolean(body.bpjs_aktif) : true;

  recordAudit(db, {
    user: actor,
    patientId: pendaftaran.patient_id,
    table: 'pendaftaran',
    recordId: pendaftaran.id,
    activity: 'validasi_pendaftaran',
    before: { status_pendaftaran: 'menunggu' },
    after: { status_pendaftaran: 'terdaftar' },
    note: hasBpjs
      ? 'Identitas, kunjungan, dan kepesertaan BPJS dicek petugas.'
      : 'Identitas dan kunjungan dicek petugas.',
  });

  saveDb(db);
  const queue = db.queues.find((q) => q.pendaftaran_id === pendaftaran.id);
  res.json({
    message: 'Check-in berhasil diverifikasi. Pasien siap dipanggil ke poli.',
    data: queue ? enrichQueue(db, queue) : pendaftaran,
  });
});

// ---------- Tree 2: Queue Control Actions (panggil, panggil-ulang, lewati, batal, berikutnya) ----------
salinaQueueRouter.post('/antrian/:id/panggil', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const entry = db.queues.find((q) => q.id === id);
  if (!entry) {
    res.status(404).json({ message: 'Antrean tidak ditemukan.' });
    return;
  }
  const pend = db.pendaftarans.find((p) => p.id === entry.pendaftaran_id);
  if (pend && pend.status_pendaftaran === 'menunggu') {
    res.status(422).json({
      message: 'Pasien belum check-in. Lakukan validasi pendaftaran sebelum memanggil.',
    });
    return;
  }
  if (!canTransitionQueueStatus(entry.status, 'called') && entry.status !== 'called') {
    res.status(422).json({ message: `Status ${entry.status} tidak dapat dipanggil.` });
    return;
  }
  const isRepeat = entry.status === 'called';
  entry.status = 'called';
  entry.skipped = false;
  entry.called_at = timestamp();
  db.riwayat_antrians.push({
    id: nextId(db, 'riwayat_antrians'),
    queue_id: entry.id,
    status: 'called',
    waktu_perubahan: timestamp(),
    diubah_oleh: actor.id,
    actor_name: actor.name,
  });
  saveDb(db);
  res.json({
    message: isRepeat
      ? `Antrean ${entry.queue_code} dipanggil ulang.`
      : `Antrean ${entry.queue_code} dipanggil.`,
    data: enrichQueue(db, entry),
  });
});

salinaQueueRouter.post('/antrian/:id/lewati', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const entry = db.queues.find((q) => q.id === id);
  if (!entry) {
    res.status(404).json({ message: 'Antrean tidak ditemukan.' });
    return;
  }
  if (!['waiting', 'called'].includes(entry.status)) {
    res.status(422).json({ message: 'Hanya antrean menunggu atau dipanggil yang dapat dilewati.' });
    return;
  }
  entry.status = 'waiting';
  entry.skipped = true;
  db.riwayat_antrians.push({
    id: nextId(db, 'riwayat_antrians'),
    queue_id: entry.id,
    status: 'waiting',
    skipped: true,
    waktu_perubahan: timestamp(),
    diubah_oleh: actor.id,
    actor_name: actor.name,
  });
  saveDb(db);
  res.json({
    message: `Giliran ${entry.queue_code} ditunda (dilewati) dan tetap di daftar tunggu.`,
    data: enrichQueue(db, entry),
  });
});

salinaQueueRouter.post('/antrian/:id/batal', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const alasan = String(req.body?.alasan ?? 'Dibatalkan').trim();
  const entry = db.queues.find((q) => q.id === id);
  if (!entry) {
    res.status(404).json({ message: 'Antrean tidak ditemukan.' });
    return;
  }
  if (['completed', 'cancelled'].includes(entry.status)) {
    res.status(422).json({ message: 'Antrean yang sudah selesai atau batal tidak dapat dibatalkan.' });
    return;
  }
  entry.status = 'cancelled';
  entry.completed_at = timestamp();
  if (entry.pendaftaran_id) {
    const pend = db.pendaftarans.find((p) => p.id === entry.pendaftaran_id);
    if (pend) {
      pend.status_pendaftaran = 'dibatalkan';
      pend.waktu_batal = timestamp();
      pend.alasan_batal = alasan;
      const slot = db.slots.find((s) => s.id === pend.slot_id);
      if (slot) slot.status = 'free';
    }
  }
  db.riwayat_antrians.push({
    id: nextId(db, 'riwayat_antrians'),
    queue_id: entry.id,
    status: 'cancelled',
    waktu_perubahan: timestamp(),
    diubah_oleh: actor.id,
    actor_name: actor.name,
  });
  saveDb(db);
  res.json({
    message: `Antrean ${entry.queue_code} dibatalkan.`,
    data: enrichQueue(db, entry),
  });
});

// ---------- Tree 2: Portal Pasien (Identitas RM/Kode + Tgl Lahir) & Task Perubahan Data ----------
salinaQueueRouter.post('/portal/login', (req, res) => {
  const db = getDb();
  const identitas = String(req.body?.identitas ?? '').trim().toUpperCase();
  const dob = String(req.body?.tanggal_lahir ?? '').trim();

  if (!identitas || !dob) {
    res.status(422).json({ message: 'Nomor RM / kode pendaftaran dan tanggal lahir wajib diisi.' });
    return;
  }

  let patient = null;
  if (identitas.startsWith('SLN-')) {
    const pend = db.pendaftarans.find((p) => p.kode_pendaftaran.toUpperCase() === identitas);
    if (pend) patient = db.patients.find((p) => p.id === pend.patient_id) ?? null;
  } else {
    patient = db.patients.find((p) => p.mrn.toUpperCase() === identitas) ?? null;
  }

  if (!patient || patient.dob !== dob) {
    res.status(401).json({ message: 'Nomor RM / kode pendaftaran atau tanggal lahir tidak cocok.' });
    return;
  }

  const today = getTodayIsoDate();
  const visits = db.queues
    .filter((q) => q.patient_id === patient!.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((q) => enrichQueue(db, q));

  const active = visits.find(
    (v) =>
      v.queue_date >= today &&
      ['waiting', 'called', 'in_consultation'].includes(v.status),
  ) ?? null;

  let posisi = null;
  if (active) {
    const poliQueues = sortQueueEntries(
      db.queues.filter(
        (q) =>
          q.department_id === active.department_id &&
          q.queue_date === active.queue_date &&
          ['waiting', 'called', 'in_consultation'].includes(q.status),
      ),
    );
    const waitingAhead = poliQueues.filter(
      (q) =>
        ['waiting', 'called'].includes(q.status) && q.queue_number < active.queue_number,
    );
    posisi = {
      urutan: [...waitingAhead.slice(-3).map((q) => q.queue_code), active.queue_code],
      sedang_dipanggil: poliQueues.filter((q) => q.status === 'called').map((q) => q.queue_code),
      sedang_diperiksa: poliQueues.filter((q) => q.status === 'in_consultation').map((q) => q.queue_code),
      sebelum_anda: waitingAhead.length,
    };
  }

  res.json({
    data: {
      pasien: formatPatientSafeProfile(db, patient.id),
      aktif: active,
      posisi,
      kunjungan: visits,
      ringkasan: {
        total: visits.length,
        selesai: visits.filter((v) => v.status === 'completed').length,
        dibatalkan: visits.filter((v) => v.status === 'cancelled').length,
      },
    },
  });
});

salinaQueueRouter.get('/perubahan-data', (_req, res) => {
  const db = getDb();
  const data = db.tasks
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((t) => {
      const p = db.patients.find((pat) => pat.id === t.patient_id);
      return {
        ...t,
        patient_name: p ? `${p.first_name} ${p.last_name}` : 'Pasien',
        patient_mrn: p?.mrn ?? '—',
      };
    });
  res.json({ data });
});

salinaQueueRouter.post('/portal/perubahan-data', (req, res) => {
  const db = getDb();
  const patientId = Number(req.body?.patient_id);
  const pesan = String(req.body?.pesan ?? '').trim();
  if (!db.patients.some((p) => p.id === patientId) || pesan.length < 5) {
    res.status(422).json({ message: 'Pasien dan keterangan perubahan (min. 5 karakter) wajib diisi.' });
    return;
  }

  const task = {
    id: nextId(db, 'tasks'),
    patient_id: patientId,
    pesan,
    status: 'requested' as const,
    handled_by: null,
    created_at: timestamp(),
    completed_at: null,
  };
  db.tasks.unshift(task);
  saveDb(db);
  res.status(201).json({
    message: 'Pengajuan perubahan data berhasil dicatat dan akan diverifikasi petugas.',
    data: task,
  });
});

salinaQueueRouter.post('/perubahan-data/:id/selesai', (req, res) => {
  const db = getDb();
  const actor = getActorUser(db, req);
  const id = Number(req.params.id);
  const task = db.tasks.find((t) => t.id === id);
  if (!task) {
    res.status(404).json({ message: 'Pengajuan perubahan data tidak ditemukan.' });
    return;
  }
  task.status = 'completed';
  task.handled_by = actor.id;
  task.completed_at = timestamp();
  saveDb(db);
  res.json({ message: 'Pengajuan perubahan data ditandai selesai.', data: task });
});
