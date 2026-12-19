import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Plus,
  Search,
  SkipForward,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatShortDate, formatTime } from '../lib/clinicMath';
import type {
  Department,
  Patient,
  PatientChangeTask,
  QueueEntry,
  QueuePriority,
  QueueStatus,
  StaffUser,
} from '../types/clinic';
import { Modal } from './Modal';

interface QueueViewProps {
  queues: QueueEntry[];
  departments: Department[];
  patients: Patient[];
  staff: StaffUser[];
  activeProviderId: number;
  today: string;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onOpenEncounter: (encounterId: number) => void;
  onOpenPatientChart: (patientId: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const STATUS_LABELS: Record<QueueStatus, { label: string; className: string }> = {
  waiting: { label: 'Menunggu', className: 'text-slate-700' },
  called: { label: 'Dipanggil', className: 'text-amber-700 font-medium' },
  in_consultation: { label: 'Sedang Diperiksa', className: 'text-teal-700 font-medium' },
  completed: { label: 'Selesai', className: 'text-emerald-700' },
  cancelled: { label: 'Dibatalkan', className: 'text-slate-400 line-through' },
  no_show: { label: 'Tidak Hadir', className: 'text-red-700' },
};

export function QueueView({
  queues,
  departments,
  patients,
  staff,
  activeProviderId,
  today,
  loading,
  onRefresh,
  onOpenEncounter,
  onOpenPatientChart,
  onNotify,
}: QueueViewProps) {
  const [subTab, setSubTab] = useState<'antrean' | 'jadwal' | 'perubahan'>('antrean');
  const [selectedDeptId, setSelectedDeptId] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | QueueStatus>('all');
  const [searchCode, setSearchCode] = useState('');
  const [callingNext, setCallingNext] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Offline Check-in modal state
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [patientId, setPatientId] = useState<string>('');
  const [deptId, setDeptId] = useState<string>(String(departments[0]?.id ?? 1));
  const [doctorId, setDoctorId] = useState<string>(String(activeProviderId));
  const [priority, setPriority] = useState<QueuePriority>('normal');
  const [visitReason, setVisitReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageHint, setTriageHint] = useState<string | null>(null);

  // Tree 2 Validasi Check-In Modal
  const [validatingEntry, setValidatingEntry] = useState<QueueEntry | null>(null);
  const [checkIdentitas, setCheckIdentitas] = useState(true);
  const [checkKunjungan, setCheckKunjungan] = useState(true);
  const [checkBpjs, setCheckBpjs] = useState(true);
  const [validatingSubmit, setValidatingSubmit] = useState(false);

  // Tree 2 Jadwal & Slot inspector
  const [jadwalTanggal, setJadwalTanggal] = useState(today);
  const [jadwalList, setJadwalList] = useState<
    Array<{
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
    }>
  >([]);
  const [selectedJadwalId, setSelectedJadwalId] = useState<number | null>(null);
  const [jadwalSlots, setJadwalSlots] = useState<
    Array<{
      id_slot: number;
      mulai: string;
      selesai: string;
      sisa_kuota: number;
      bisa_dipilih: boolean;
      status: string;
      pendaftar: string[];
      keterangan: string;
    }>
  >([]);
  const [loadingJadwal, setLoadingJadwal] = useState(false);

  // Tree 2 Pengajuan Perubahan Data (Task)
  const [tasks, setTasks] = useState<PatientChangeTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);

  const doctors = useMemo(
    () => staff.filter((s) => s.role === 'doctor' || s.role === 'manager'),
    [staff],
  );

  const loadJadwal = useCallback(async (tanggal: string) => {
    setLoadingJadwal(true);
    try {
      const res = await clinicApi.getJadwalHarian(tanggal);
      setJadwalList(res.data.jadwal);
      const firstId = res.data.jadwal[0]?.id_jadwal ?? null;
      setSelectedJadwalId(firstId);
      if (firstId) {
        const slotRes = await clinicApi.getJadwalSlots(firstId);
        setJadwalSlots(slotRes.data);
      } else {
        setJadwalSlots([]);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat jadwal praktik.', 'error');
    } finally {
      setLoadingJadwal(false);
    }
  }, [onNotify]);

  const loadTasks = useCallback(async () => {
    setLoadingTasks(true);
    try {
      const res = await clinicApi.listDataChangeTasks();
      setTasks(res.data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat pengajuan perubahan data.', 'error');
    } finally {
      setLoadingTasks(false);
    }
  }, [onNotify]);

  useEffect(() => {
    if (subTab === 'jadwal') void loadJadwal(jadwalTanggal);
    if (subTab === 'perubahan') void loadTasks();
  }, [subTab, jadwalTanggal, loadJadwal, loadTasks]);

  const counts = useMemo(() => {
    const scope =
      selectedDeptId === 'all'
        ? queues
        : queues.filter((q) => q.department_id === selectedDeptId);
    return {
      total: scope.length,
      waiting: scope.filter((q) => q.status === 'waiting').length,
      pendingCheckIn: scope.filter(
        (q) => q.pendaftaran?.status_pendaftaran === 'menunggu' && q.status === 'waiting',
      ).length,
      active: scope.filter((q) => q.status === 'called' || q.status === 'in_consultation').length,
      completed: scope.filter((q) => q.status === 'completed').length,
      urgentWaiting: scope.filter((q) => q.status === 'waiting' && q.priority === 'urgent').length,
    };
  }, [queues, selectedDeptId]);

  const filteredQueues = useMemo(() => {
    const qLower = searchCode.trim().toLowerCase();
    return queues.filter((entry) => {
      if (selectedDeptId !== 'all' && entry.department_id !== selectedDeptId) {
        return false;
      }
      if (statusFilter !== 'all' && entry.status !== statusFilter) {
        return false;
      }
      if (qLower) {
        const patientName = `${entry.patient?.first_name ?? ''} ${entry.patient?.last_name ?? ''}`.toLowerCase();
        const bookingCode = (entry.pendaftaran?.kode_pendaftaran ?? '').toLowerCase();
        const mrn = (entry.patient?.mrn ?? '').toLowerCase();
        return (
          entry.queue_code.toLowerCase().includes(qLower) ||
          bookingCode.includes(qLower) ||
          mrn.includes(qLower) ||
          patientName.includes(qLower)
        );
      }
      return true;
    });
  }, [queues, selectedDeptId, statusFilter, searchCode]);

  const callNextDepartmentId =
    selectedDeptId === 'all' ? (departments[0]?.id ?? 1) : selectedDeptId;

  const handleCallNext = async () => {
    setCallingNext(true);
    try {
      const res = await clinicApi.callNextQueue(callNextDepartmentId);
      onNotify(res.message, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memanggil pasien berikutnya.', 'error');
    } finally {
      setCallingNext(false);
    }
  };

  const handleCallTicket = async (entry: QueueEntry) => {
    setBusyId(entry.id);
    try {
      const res = await clinicApi.callQueueTicket(entry.id);
      onNotify(res.message, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memanggil nomor antrean.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSkipTicket = async (entry: QueueEntry) => {
    setBusyId(entry.id);
    try {
      const res = await clinicApi.skipQueueTicket(entry.id);
      onNotify(res.message, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal melewati antrean.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelTicket = async (entry: QueueEntry) => {
    setBusyId(entry.id);
    try {
      const res = await clinicApi.cancelQueueTicket(entry.id, 'Dibatalkan oleh petugas loket');
      onNotify(res.message, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membatalkan antrean.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleStartEncounter = async (entry: QueueEntry) => {
    setBusyId(entry.id);
    try {
      if (entry.encounter_id) {
        onOpenEncounter(entry.encounter_id);
        return;
      }
      if (entry.pendaftaran?.status_pendaftaran === 'menunggu') {
        onNotify('Validasi check-in pasien terlebih dahulu sebelum pemeriksaan dimulai.', 'error');
        return;
      }
      const res = await clinicApi.createEncounter({
        patient_id: entry.patient_id,
        queue_id: entry.id,
        department_id: entry.department_id,
        provider_id: entry.doctor_id ?? activeProviderId,
        reason: entry.visit_reason,
      });
      await onRefresh();
      onNotify(`Kunjungan ${res.data.encounter_number} dibuka.`, 'success');
      onOpenEncounter(res.data.id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuka kunjungan.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleValidateCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!validatingEntry?.pendaftaran) return;
    setValidatingSubmit(true);
    try {
      const hasBpjs =
        (validatingEntry.patient?.insurance_provider ?? '').toLowerCase().includes('bpjs') &&
        Boolean(validatingEntry.patient?.insurance_number);
      const res = await clinicApi.validateRegistrationCheckIn(validatingEntry.pendaftaran.id, {
        identitas_sesuai: checkIdentitas,
        kunjungan_sesuai: checkKunjungan,
        ...(hasBpjs ? { bpjs_aktif: checkBpjs } : {}),
      });
      onNotify(res.message, 'success');
      setValidatingEntry(null);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Validasi check-in gagal.', 'error');
    } finally {
      setValidatingSubmit(false);
    }
  };

  const handleSuggestTriage = async () => {
    if (!visitReason.trim()) {
      setTriageHint('Masukkan keluhan kunjungan terlebih dahulu untuk saran triase.');
      return;
    }
    setTriageLoading(true);
    setTriageHint(null);
    try {
      const res = await clinicApi.aiSuggestTriage(visitReason.trim());
      setPriority(res.suggestion.priority);
      const matchedDept = departments.find((d) => d.code === res.suggestion.department_code);
      if (matchedDept) setDeptId(String(matchedDept.id));
      const priorityText = res.suggestion.priority === 'urgent' ? 'GAWAT DARURAT' : 'NORMAL';
      setTriageHint(
        `Saran ${priorityText} · ${res.suggestion.department_code} — ${res.suggestion.rationale}`,
      );
    } catch (err) {
      setTriageHint(err instanceof Error ? err.message : 'Saran triase tidak tersedia.');
    } finally {
      setTriageLoading(false);
    }
  };

  const handleCheckInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!patientId) {
      setFormError('Silakan pilih pasien untuk didaftarkan ke antrean.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await clinicApi.enqueuePatient({
        patient_id: Number(patientId),
        department_id: Number(deptId),
        doctor_id: doctorId ? Number(doctorId) : null,
        priority,
        visit_reason: visitReason.trim() || null,
      });
      await onRefresh();
      onNotify(res.message, 'success');
      setCheckInOpen(false);
      setPatientId('');
      setVisitReason('');
      setPriority('normal');
      setTriageHint(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Tidak dapat menambahkan pasien ke antrean.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectScheduleSlots = async (jadwalId: number) => {
    setSelectedJadwalId(jadwalId);
    try {
      const slotRes = await clinicApi.getJadwalSlots(jadwalId);
      setJadwalSlots(slotRes.data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat slot.', 'error');
    }
  };

  const handleCompleteTask = async (taskId: number) => {
    try {
      const res = await clinicApi.completeDataChangeTask(taskId);
      onNotify(res.message, 'success');
      await loadTasks();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menandai task selesai.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 font-mono">
            {formatShortDate(today)} · Papan Antrean &amp; Resepsionis Salina
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Antrean &amp; Check-In
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCallNext}
            disabled={callingNext}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {callingNext ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <BellRing className="h-4 w-4 text-amber-600" aria-hidden="true" />
            )}
            <span>
              Panggil Berikutnya
              {selectedDeptId !== 'all'
                ? ` (${departments.find((d) => d.id === selectedDeptId)?.code ?? ''})`
                : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDeptId(String(selectedDeptId === 'all' ? (departments[0]?.id ?? 1) : selectedDeptId));
              setPatientId(patients[0] ? String(patients[0].id) : '');
              setFormError(null);
              setTriageHint(null);
              setCheckInOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Daftarkan Antrean Loket</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs (Tree 2 Modules) */}
      <div
        className="inline-flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1"
        role="tablist"
        aria-label="Sub-modul antrean"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'antrean'}
          onClick={() => setSubTab('antrean')}
          className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            subTab === 'antrean'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Papan Antrean &amp; Validasi Check-In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'jadwal'}
          onClick={() => setSubTab('jadwal')}
          className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            subTab === 'jadwal'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Jadwal Praktik &amp; Kuota Slot
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'perubahan'}
          onClick={() => setSubTab('perubahan')}
          className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            subTab === 'perubahan'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Pengajuan Perubahan Data
        </button>
      </div>

      {subTab === 'antrean' && (
        <>
          {/* Summary strip */}
          <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Total Hari Ini</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {counts.total}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Menunggu Antrean</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {counts.waiting}
                </span>
                {counts.pendingCheckIn > 0 && (
                  <span className="text-xs font-medium text-amber-700">
                    {counts.pendingCheckIn} belum check-in
                  </span>
                )}
                {counts.urgentWaiting > 0 && (
                  <span className="text-xs font-medium text-red-700">
                    {counts.urgentWaiting} darurat
                  </span>
                )}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Dipanggil / Diperiksa</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-teal-700">
                {counts.active}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Selesai</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {counts.completed}
              </p>
            </div>
          </div>

          {/* Filters toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1"
              role="group"
              aria-label="Filter antrean berdasarkan poli"
            >
              <button
                type="button"
                onClick={() => setSelectedDeptId('all')}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedDeptId === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                Semua Poli
              </button>
              {departments.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => setSelectedDeptId(dept.id)}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedDeptId === dept.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {dept.name}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  placeholder="Cari kode SLN / RM / nama..."
                  className="rounded-md border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-700 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <label htmlFor="queue-status-filter" className="text-xs font-medium text-slate-500">
                Status
              </label>
              <select
                id="queue-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | QueueStatus)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="all">Semua status</option>
                <option value="waiting">Menunggu</option>
                <option value="called">Dipanggil</option>
                <option value="in_consultation">Sedang Diperiksa</option>
                <option value="completed">Selesai</option>
                <option value="cancelled">Dibatalkan</option>
              </select>
            </div>
          </div>

          {/* Queue table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[880px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3">Antrean &amp; Booking</th>
                  <th className="px-4 py-3">Pasien</th>
                  <th className="px-4 py-3">Poli / Jadwal</th>
                  <th className="px-4 py-3">Keluhan</th>
                  <th className="px-4 py-3">Status &amp; Check-In</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && filteredQueues.length === 0 ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={6} className="px-4 py-3.5">
                        <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : filteredQueues.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <p className="text-sm font-medium text-slate-800">
                        Tidak ada antrean yang sesuai dengan filter
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Daftarkan pasien atau ubah filter pencarian untuk melihat antrean hari ini.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredQueues.map((entry) => {
                    const statusMeta = STATUS_LABELS[entry.status];
                    const isBusy = busyId === entry.id;
                    const needsCheckIn = entry.pendaftaran?.status_pendaftaran === 'menunggu';
                    return (
                      <tr key={entry.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                            {entry.queue_code}
                          </div>
                          {entry.pendaftaran?.kode_pendaftaran && (
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {entry.pendaftaran.kode_pendaftaran}
                            </div>
                          )}
                          <div className="mt-0.5 text-xs text-slate-500">
                            {entry.priority === 'urgent' ? (
                              <span className="font-medium text-red-700">Darurat</span>
                            ) : (
                              <span>{entry.pendaftaran?.jenis_pendaftaran === 'online' ? 'Online' : 'Loket'}</span>
                            )}
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{formatTime(entry.created_at)}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenPatientChart(entry.patient_id)}
                            className="font-medium text-slate-900 hover:text-teal-700 hover:underline text-left"
                          >
                            {entry.patient
                              ? `${entry.patient.first_name} ${entry.patient.last_name}`
                              : `Pasien #${entry.patient_id}`}
                          </button>
                          <div className="mt-0.5 font-mono text-xs text-slate-500">
                            {entry.patient?.mrn ?? '—'}
                            {entry.patient?.insurance_provider
                              ? ` · ${entry.patient.insurance_provider}`
                              : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <div className="text-slate-800">{entry.department?.name ?? '—'}</div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {entry.doctor?.name ?? 'Belum ditentukan'}
                          </div>
                          {entry.jam_kunjungan && (
                            <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                              Slot {entry.jam_kunjungan.mulai}–{entry.jam_kunjungan.selesai}
                            </div>
                          )}
                        </td>
                        <td className="max-w-xs px-4 py-3 align-top text-slate-700">
                          <p className="line-clamp-2 text-xs leading-relaxed">
                            {entry.visit_reason || 'Konsultasi rutin'}
                          </p>
                        </td>
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <div className={`text-xs ${statusMeta.className}`}>
                            {statusMeta.label}
                            {entry.skipped && entry.status === 'waiting' ? ' (Dilewati)' : ''}
                          </div>
                          {entry.pendaftaran && (
                            <div
                              className={`mt-0.5 text-[11px] ${
                                needsCheckIn ? 'font-medium text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {needsCheckIn
                                ? 'Belum Check-In'
                                : entry.pendaftaran.status_pendaftaran === 'dibatalkan'
                                  ? 'Booking Batal'
                                  : 'Check-In Tervalidasi'}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {needsCheckIn && entry.status !== 'cancelled' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setValidatingEntry(entry);
                                  setCheckIdentitas(true);
                                  setCheckKunjungan(true);
                                  setCheckBpjs(true);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                              >
                                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Validasi Check-In</span>
                              </button>
                            )}

                            {!needsCheckIn && (entry.status === 'waiting' || entry.status === 'called') && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleCallTicket(entry)}
                                  className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                                >
                                  {entry.status === 'called' ? 'Panggil Ulang' : 'Panggil'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleSkipTicket(entry)}
                                  title="Lewati sementara (tetap di antrean)"
                                  className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 whitespace-nowrap"
                                >
                                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Lewati</span>
                                </button>
                              </>
                            )}

                            {!['completed', 'cancelled'].includes(entry.status) && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleCancelTicket(entry)}
                                title="Batalkan antrean"
                                className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}

                            {!needsCheckIn && entry.status !== 'cancelled' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleStartEncounter(entry)}
                                className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-xs font-medium text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-60 whitespace-nowrap shrink-0"
                              >
                                <span>
                                  {entry.encounter_id
                                    ? 'Buka Rekam Medis'
                                    : entry.status === 'completed'
                                      ? 'Kunjungan Baru'
                                      : 'Mulai Periksa'}
                                </span>
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subTab === 'jadwal' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CalendarClock className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>Jadwal Praktik Dokter &amp; Okupansi Slot</span>
            </div>
            <input
              type="date"
              aria-label="Tanggal jadwal"
              value={jadwalTanggal}
              onChange={(e) => setJadwalTanggal(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              {loadingJadwal ? (
                <div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500">
                  Memuat jadwal praktik...
                </div>
              ) : jadwalList.length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500">
                  Tidak ada jadwal dokter pada tanggal ini.
                </div>
              ) : (
                jadwalList.map((j) => {
                  const active = j.id_jadwal === selectedJadwalId;
                  return (
                    <button
                      key={j.id_jadwal}
                      type="button"
                      onClick={() => void handleSelectScheduleSlots(j.id_jadwal)}
                      className={`w-full rounded-lg border p-4 text-left transition-colors ${
                        active
                          ? 'border-teal-700 bg-teal-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm text-slate-900">{j.dokter}</div>
                          <div className="text-xs text-slate-600">
                            {j.layanan} ({j.kode_antrian}) · {j.lokasi}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-medium text-teal-700">
                          {j.kuota_terpakai}/{j.kuota_total} terisi
                        </span>
                      </div>
                      <div className="mt-2 font-mono text-xs text-slate-500">
                        Jam {j.jam_praktik.mulai}–{j.jam_praktik.selesai} · {j.jumlah_slot} slot
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
              <h3 className="text-sm font-semibold text-slate-900">Rincian Slot 30 Menit</h3>
              <p className="text-xs text-slate-500">
                Menampilkan slot kosong dan pendaftar yang sudah mengikat slot waktu.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {jadwalSlots.map((sl) => (
                  <div
                    key={sl.id_slot}
                    className={`rounded-md border p-2.5 text-xs ${
                      sl.status === 'busy'
                        ? 'border-teal-200 bg-teal-50/40'
                        : sl.bisa_dipilih
                          ? 'border-slate-200 bg-white'
                          : 'border-slate-100 bg-slate-50 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono font-semibold text-slate-900">
                      <span>{sl.mulai}–{sl.selesai}</span>
                      <span className="text-[11px] font-normal text-slate-500">
                        {sl.status === 'busy' ? 'Terisi' : sl.keterangan}
                      </span>
                    </div>
                    {sl.pendaftar.length > 0 && (
                      <div className="mt-1 truncate text-[11px] text-teal-800">
                        {sl.pendaftar.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {subTab === 'perubahan' && (
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Permintaan Perubahan Data dari Portal Pasien (Task)
            </h2>
            <p className="text-xs text-slate-500">
              Verifikasi identitas pasien dan perbarui profil sebelum menandai permintaan selesai.
            </p>
          </div>
          {loadingTasks ? (
            <div className="p-6 text-xs text-slate-500">Memuat daftar pengajuan...</div>
          ) : tasks.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada pengajuan perubahan data dari pasien.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tasks.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900">{t.patient_name}</span>
                      <span className="font-mono text-slate-500">{t.patient_mrn}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          t.status === 'completed'
                            ? 'text-emerald-700 font-medium'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {t.status === 'completed' ? 'Selesai' : 'Menunggu Verifikasi'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700">{t.pesan}</p>
                    <p className="font-mono text-[11px] text-slate-400">
                      Diajukan {formatShortDate(t.created_at)} {formatTime(t.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenPatientChart(t.patient_id)}
                      className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Buka Profil RM
                    </button>
                    {t.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => void handleCompleteTask(t.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tandai Selesai</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Validasi Check-In Modal (Tree 2) */}
      <Modal
        open={Boolean(validatingEntry)}
        title="Validasi Check-In Pendaftaran"
        subtitle={
          validatingEntry
            ? `Verifikasi kedatangan ${validatingEntry.pendaftaran?.kode_pendaftaran ?? ''} (${validatingEntry.queue_code})`
            : ''
        }
        onClose={() => setValidatingEntry(null)}
      >
        {validatingEntry && (
          <form onSubmit={handleValidateCheckIn} className="space-y-4">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-slate-900">
                {validatingEntry.patient
                  ? `${validatingEntry.patient.first_name} ${validatingEntry.patient.last_name}`
                  : 'Pasien'}
              </div>
              <div className="font-mono text-slate-600">
                RM: {validatingEntry.patient?.mrn} · Penjamin:{' '}
                {validatingEntry.patient?.insurance_provider || 'Umum'}
                {validatingEntry.patient?.insurance_number
                  ? ` (${validatingEntry.patient.insurance_number})`
                  : ''}
              </div>
              <div className="text-slate-600">
                {validatingEntry.department?.name} · {validatingEntry.doctor?.name ?? 'Dokter'}
              </div>
            </div>

            <div className="space-y-2.5 text-xs text-slate-800">
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={checkIdentitas}
                  onChange={(e) => setCheckIdentitas(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span>Identitas pasien (KTP / kartu RM) sesuai</span>
              </label>
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={checkKunjungan}
                  onChange={(e) => setCheckKunjungan(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span>Poli tujuan, dokter, dan jadwal kunjungan sesuai</span>
              </label>
              {(validatingEntry.patient?.insurance_provider ?? '').toLowerCase().includes('bpjs') &&
                validatingEntry.patient?.insurance_number && (
                  <label className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checkBpjs}
                      onChange={(e) => setCheckBpjs(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700"
                    />
                    <span>Kepesertaan BPJS Kesehatan aktif dan terverifikasi</span>
                  </label>
                )}
            </div>

            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setValidatingEntry(null)}
                className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={validatingSubmit}
                className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {validatingSubmit && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Setujui Check-In</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Offline Check-in modal */}
      <Modal
        open={checkInOpen}
        title="Daftarkan Pasien ke Antrean Loket"
        subtitle="Terbitkan nomor antrean harian berurutan (status check-in langsung tervalidasi)."
        onClose={() => setCheckInOpen(false)}
      >
        <form onSubmit={handleCheckInSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="checkin-patient" className="mb-1 block text-xs font-medium text-slate-700">
              Pasien
            </label>
            <select
              id="checkin-patient"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              required
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            >
              <option value="">Pilih pasien terdaftar...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.first_name} {p.last_name} ({p.mrn})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="checkin-dept" className="mb-1 block text-xs font-medium text-slate-700">
                Poli / Departemen
              </label>
              <select
                id="checkin-dept"
                value={deptId}
                onChange={(e) => setDeptId(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="checkin-doctor" className="mb-1 block text-xs font-medium text-slate-700">
                Dokter Tujuan
              </label>
              <select
                id="checkin-doctor"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="">Belum ditentukan</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="checkin-reason" className="text-xs font-medium text-slate-700">
                Keluhan Utama / Alasan Kunjungan
              </label>
              <button
                type="button"
                onClick={handleSuggestTriage}
                disabled={triageLoading}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 disabled:opacity-60"
              >
                {triageLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                )}
                <span>Saran Triase</span>
              </button>
            </div>
            <textarea
              id="checkin-reason"
              rows={2}
              value={visitReason}
              onChange={(e) => setVisitReason(e.target.value)}
              placeholder="mis. Demam dan sakit tenggorokan sejak 2 hari"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
            {triageHint && <p className="mt-1.5 text-xs text-slate-600">{triageHint}</p>}
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700">Prioritas</span>
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-1">
              {(['normal', 'urgent'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriority(level)}
                  className={`rounded px-4 py-1.5 text-xs font-medium transition-colors ${
                    priority === level
                      ? level === 'urgent'
                        ? 'bg-red-700 text-white'
                        : 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {level === 'urgent' ? 'Darurat' : 'Normal'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setCheckInOpen(false)}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Masukkan Antrean</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
