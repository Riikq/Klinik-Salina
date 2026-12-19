import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BellRing,
  Loader2,
  Plus,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatShortDate, formatTime } from '../lib/clinicMath';
import type {
  Department,
  Patient,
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
  const [selectedDeptId, setSelectedDeptId] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | QueueStatus>('all');
  const [callingNext, setCallingNext] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Check-in modal state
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

  const doctors = useMemo(
    () => staff.filter((s) => s.role === 'doctor'),
    [staff],
  );

  const counts = useMemo(() => {
    const scope =
      selectedDeptId === 'all'
        ? queues
        : queues.filter((q) => q.department_id === selectedDeptId);
    return {
      total: scope.length,
      waiting: scope.filter((q) => q.status === 'waiting').length,
      active: scope.filter((q) => q.status === 'called' || q.status === 'in_consultation').length,
      completed: scope.filter((q) => q.status === 'completed').length,
      urgentWaiting: scope.filter((q) => q.status === 'waiting' && q.priority === 'urgent').length,
    };
  }, [queues, selectedDeptId]);

  const filteredQueues = useMemo(() => {
    return queues.filter((entry) => {
      if (selectedDeptId !== 'all' && entry.department_id !== selectedDeptId) {
        return false;
      }
      if (statusFilter !== 'all' && entry.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [queues, selectedDeptId, statusFilter]);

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

  const handleStartEncounter = async (entry: QueueEntry) => {
    setBusyId(entry.id);
    try {
      if (entry.encounter_id) {
        onOpenEncounter(entry.encounter_id);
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

  const handleStatusChange = async (id: number, status: QueueStatus) => {
    setBusyId(id);
    try {
      await clinicApi.updateQueueStatus(id, status);
      await onRefresh();
      onNotify(`Status antrean diubah menjadi ${STATUS_LABELS[status].label}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui status antrean.', 'error');
    } finally {
      setBusyId(null);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 font-mono">
            {formatShortDate(today)} · Papan Antrean Harian
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Antrean Pasien
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCallNext}
            disabled={callingNext}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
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
            className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Daftarkan Antrean</span>
          </button>
        </div>
      </div>

      {/* Summary strip — single flat surface with hairline dividers */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Total Hari Ini</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {counts.total}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Menunggu</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {counts.waiting}
            </span>
            {counts.urgentWaiting > 0 && (
              <span className="text-xs font-medium text-red-700">
                {counts.urgentWaiting} darurat
              </span>
            )}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Sedang Berjalan</p>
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

        <div className="flex items-center gap-2">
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
            <option value="no_show">Tidak Hadir</option>
          </select>
        </div>
      </div>

      {/* High-density queue table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="px-4 py-3">No. Antrean</th>
              <th className="px-4 py-3">Pasien</th>
              <th className="px-4 py-3">Poli / Dokter</th>
              <th className="px-4 py-3">Keluhan Kunjungan</th>
              <th className="px-4 py-3">Status</th>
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
                    Daftarkan pasien ke antrean atau reset filter status untuk melihat papan antrean hari ini.
                  </p>
                </td>
              </tr>
            ) : (
              filteredQueues.map((entry) => {
                const statusMeta = STATUS_LABELS[entry.status];
                const isBusy = busyId === entry.id;
                return (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {entry.queue_code}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {entry.priority === 'urgent' ? (
                          <span className="font-medium text-red-700">Darurat</span>
                        ) : (
                          <span>Normal</span>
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
                        {entry.patient?.blood_type ? ` · ${entry.patient.blood_type}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="text-slate-800">{entry.department?.name ?? '—'}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {entry.doctor?.name ?? 'Belum ditentukan'}
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3 align-top text-slate-700">
                      <p className="line-clamp-2 text-xs leading-relaxed">
                        {entry.visit_reason || 'Konsultasi rutin'}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <span className={`text-xs ${statusMeta.className}`}>
                        {statusMeta.label}
                      </span>
                      {entry.status === 'called' && entry.called_at && (
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                          pukul {formatTime(entry.called_at)}
                        </div>
                      )}
                      {entry.status === 'in_consultation' && entry.called_at && (
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                          Mulai {formatTime(entry.called_at)}
                        </div>
                      )}
                      {entry.status === 'completed' && entry.completed_at && (
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                          Selesai {formatTime(entry.completed_at)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {(entry.status === 'waiting' || entry.status === 'called') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(entry.id, 'no_show')}
                            className="rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 whitespace-nowrap"
                          >
                            Tidak Hadir
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStartEncounter(entry)}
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
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Check-in modal */}
      <Modal
        open={checkInOpen}
        title="Daftarkan Pasien ke Antrean"
        subtitle="Terbitkan nomor antrean harian berurutan dan sarankan prioritas triase."
        onClose={() => setCheckInOpen(false)}
      >
        <form onSubmit={handleCheckInSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="checkin-patient"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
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
              <label
                htmlFor="checkin-dept"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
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
              <label
                htmlFor="checkin-doctor"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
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
              <label
                htmlFor="checkin-reason"
                className="text-xs font-medium text-slate-700"
              >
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
            {triageHint && (
              <p className="mt-1.5 text-xs text-slate-600">{triageHint}</p>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700">
              Prioritas
            </span>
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
