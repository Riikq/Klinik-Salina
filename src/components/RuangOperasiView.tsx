import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  Loader2,
  Plus,
  Square,
  XCircle,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatShortDate } from '../lib/clinicMath';
import type {
  ClinicLocation,
  Patient,
  StaffUser,
  SurgerySchedule,
  SurgeryStatus,
} from '../types/clinic';
import { Modal } from './Modal';

interface RuangOperasiViewProps {
  patients: Patient[];
  staff: StaffUser[];
  locations: ClinicLocation[];
  today: string;
  onOpenPatientChart: (patientId: number) => void;
  onOpenEncounter: (encounterId: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const STATUS_STYLE: Record<SurgeryStatus, string> = {
  Terjadwal: 'text-slate-700 font-medium',
  Berlangsung: 'text-amber-700 font-semibold',
  'Pasca Operasi - RR': 'text-teal-700 font-semibold',
  Selesai: 'text-emerald-700 font-medium',
  Dibatalkan: 'text-slate-400 line-through',
};

export function RuangOperasiView({
  patients,
  staff,
  locations,
  today,
  onOpenPatientChart,
  onOpenEncounter,
  onNotify,
}: RuangOperasiViewProps) {
  const [surgeries, setSurgeries] = useState<SurgerySchedule[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | SurgeryStatus>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Create surgery modal
  const [createOpen, setCreateOpen] = useState(false);
  const [patientId, setPatientId] = useState(patients[0] ? String(patients[0].id) : '');
  const [okLocationId, setOkLocationId] = useState('');
  const [surgeonId, setSurgeonId] = useState('');
  const [anesthetistId, setAnesthetistId] = useState('');
  const [mulai, setMulai] = useState(`${today}T16:00`);
  const [selesai, setSelesai] = useState(`${today}T18:00`);
  const [jenisOperasi, setJenisOperasi] = useState('');
  const [saving, setSaving] = useState(false);

  // Complete / Cancel modal
  const [finishTarget, setFinishTarget] = useState<SurgerySchedule | null>(null);
  const [laporan, setLaporan] = useState('');
  const [cancelTarget, setCancelTarget] = useState<SurgerySchedule | null>(null);
  const [alasanBatal, setAlasanBatal] = useState('');

  const okRooms = useMemo(
    () => locations.filter((l) => l.jenis_lokasi === 'Ruang Operasi' && l.status === 'active'),
    [locations],
  );
  const doctors = useMemo(
    () => staff.filter((s) => s.role === 'doctor' || s.role === 'manager'),
    [staff],
  );

  useEffect(() => {
    if (!okLocationId && okRooms[0]) setOkLocationId(String(okRooms[0].id));
    if (!surgeonId) {
      const bedah = doctors.find((d) => d.jabatan.toLowerCase().includes('bedah')) ?? doctors[0];
      if (bedah) setSurgeonId(String(bedah.id));
    }
  }, [okRooms, doctors, okLocationId, surgeonId]);

  const loadSurgeries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await clinicApi.listSurgeries(
        statusFilter === 'all' ? undefined : statusFilter,
      );
      setSurgeries(res.data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat jadwal operasi.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, onNotify]);

  useEffect(() => {
    void loadSurgeries();
  }, [loadSurgeries]);

  const handleScheduleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await clinicApi.scheduleSurgery({
        id_pasien: Number(patientId),
        id_location: Number(okLocationId),
        dokter_bedah: Number(surgeonId),
        dokter_anestesi: anesthetistId ? Number(anesthetistId) : null,
        waktu_mulai: `${mulai}:00`,
        waktu_selesai: `${selesai}:00`,
        jenis_operasi: jenisOperasi.trim(),
      });
      onNotify(res.message, 'success');
      setCreateOpen(false);
      setJenisOperasi('');
      await loadSurgeries();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Penjadwalan operasi gagal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleChecklist = async (op: SurgerySchedule) => {
    setBusyId(op.id);
    try {
      const res = await clinicApi.verifySurgeryChecklist(op.id, !op.surgical_safety_verified);
      onNotify(res.message, 'success');
      await loadSurgeries();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui checklist.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleTransitionStatus = async (op: SurgerySchedule, nextStatus: SurgeryStatus) => {
    if (nextStatus === 'Selesai') {
      setFinishTarget(op);
      setLaporan('');
      return;
    }
    if (nextStatus === 'Dibatalkan') {
      setCancelTarget(op);
      setAlasanBatal('');
      return;
    }
    setBusyId(op.id);
    try {
      const res = await clinicApi.updateSurgeryStatus(op.id, { status_operasi: nextStatus });
      onNotify(res.message, 'success');
      await loadSurgeries();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengubah status operasi.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleFinishSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!finishTarget) return;
    setBusyId(finishTarget.id);
    try {
      const res = await clinicApi.updateSurgeryStatus(finishTarget.id, {
        status_operasi: 'Selesai',
        laporan_operasi: laporan.trim(),
      });
      onNotify(res.message, 'success');
      setFinishTarget(null);
      await loadSurgeries();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyelesaikan operasi.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    try {
      const res = await clinicApi.updateSurgeryStatus(cancelTarget.id, {
        status_operasi: 'Dibatalkan',
        alasan: alasanBatal.trim(),
      });
      onNotify(res.message, 'success');
      setCancelTarget(null);
      await loadSurgeries();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membatalkan operasi.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Pelayanan Medis · Deteksi Bentrok Jadwal &amp; Surgical Safety Checklist
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Ruang Operasi (OK)
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Jadwalkan Operasi</span>
        </button>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1 w-fit">
        {(
          ['all', 'Terjadwal', 'Berlangsung', 'Pasca Operasi - RR', 'Selesai', 'Dibatalkan'] as const
        ).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              statusFilter === st ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {st === 'all' ? 'Semua Status' : st}
          </button>
        ))}
      </div>

      {/* Surgery Schedule Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[920px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="px-4 py-3">Ruang &amp; Waktu</th>
              <th className="px-4 py-3">Pasien</th>
              <th className="px-4 py-3">Tindakan &amp; Tim Medis</th>
              <th className="px-4 py-3">Safety Checklist</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Kontrol Operasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                  Memuat jadwal ruang operasi...
                </td>
              </tr>
            ) : surgeries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-500">
                  Tidak ada jadwal operasi pada filter ini.
                </td>
              </tr>
            ) : (
              surgeries.map((op) => {
                const isBusy = busyId === op.id;
                return (
                  <tr key={op.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">{op.ruang}</div>
                      <div className="font-mono text-xs text-slate-600">
                        {formatShortDate(op.waktu_mulai)}
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        {op.waktu_mulai.slice(11, 16)}–{op.waktu_selesai.slice(11, 16)}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenPatientChart(op.patient_id)}
                        className="font-medium text-slate-900 hover:text-teal-700 hover:underline text-left"
                      >
                        {op.pasien_nama}
                      </button>
                      <div className="font-mono text-xs text-slate-500">{op.pasien_rm}</div>
                    </td>
                    <td className="max-w-xs px-4 py-3 align-top text-xs">
                      <div className="font-semibold text-slate-900">{op.jenis_operasi}</div>
                      <div className="mt-0.5 text-slate-600">Bedah: {op.dokter_bedah_nama}</div>
                      {op.dokter_anestesi_nama && (
                        <div className="text-slate-500">Anestesi: {op.dokter_anestesi_nama}</div>
                      )}
                      {op.catatan && (
                        <div className="mt-1 text-slate-700 italic">{op.catatan}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isBusy || op.status_operasi !== 'Terjadwal'}
                        onClick={() => void handleToggleChecklist(op)}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          op.surgical_safety_verified ? 'text-emerald-700' : 'text-amber-700'
                        } ${op.status_operasi === 'Terjadwal' ? 'hover:underline' : 'opacity-80 cursor-default'}`}
                      >
                        {op.surgical_safety_verified ? (
                          <CheckSquare className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Square className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>
                          {op.surgical_safety_verified ? 'Terverifikasi' : 'Belum Checklist'}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <span className={`text-xs ${STATUS_STYLE[op.status_operasi]}`}>
                        {op.status_operasi}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {op.status_operasi === 'Terjadwal' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTransitionStatus(op, 'Berlangsung')}
                              className="rounded bg-teal-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                            >
                              Mulai Operasi
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTransitionStatus(op, 'Dibatalkan')}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              title="Batalkan Operasi"
                            >
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        )}
                        {op.status_operasi === 'Berlangsung' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTransitionStatus(op, 'Pasca Operasi - RR')}
                            className="rounded bg-amber-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
                          >
                            Pindah ke RR
                          </button>
                        )}
                        {op.status_operasi === 'Pasca Operasi - RR' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTransitionStatus(op, 'Selesai')}
                            className="rounded bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                          >
                            Selesai &amp; Laporan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenEncounter(op.encounter_id)}
                          className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Chart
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

      {/* Create Surgery Modal */}
      <Modal
        open={createOpen}
        title="Jadwalkan Operasi Baru"
        subtitle="Sistem otomatis mencegah bentrok ruang OK atau dokter bedah pada rentang jam yang beririsan."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="op-patient" className="mb-1 block text-xs font-medium text-slate-700">
                Pasien *
              </label>
              <select
                id="op-patient"
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name} ({p.mrn})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="op-room" className="mb-1 block text-xs font-medium text-slate-700">
                Ruang Operasi *
              </label>
              <select
                id="op-room"
                required
                value={okLocationId}
                onChange={(e) => setOkLocationId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {okRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nama_lokasi}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="op-surgeon" className="mb-1 block text-xs font-medium text-slate-700">
                Dokter Bedah *
              </label>
              <select
                id="op-surgeon"
                required
                value={surgeonId}
                onChange={(e) => setSurgeonId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="op-anes" className="mb-1 block text-xs font-medium text-slate-700">
                Dokter Anestesi
              </label>
              <select
                id="op-anes"
                value={anesthetistId}
                onChange={(e) => setAnesthetistId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Opsional / Tim Anestesi</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="op-start" className="mb-1 block text-xs font-medium text-slate-700">
                Waktu Mulai *
              </label>
              <input
                id="op-start"
                type="datetime-local"
                required
                value={mulai}
                onChange={(e) => setMulai(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="op-end" className="mb-1 block text-xs font-medium text-slate-700">
                Waktu Selesai *
              </label>
              <input
                id="op-end"
                type="datetime-local"
                required
                value={selesai}
                onChange={(e) => setSelesai(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="op-jenis" className="mb-1 block text-xs font-medium text-slate-700">
              Jenis Tindakan Operasi *
            </label>
            <input
              id="op-jenis"
              required
              value={jenisOperasi}
              onChange={(e) => setJenisOperasi(e.target.value)}
              placeholder="mis. Herniotomi Inguinalis"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Simpan Jadwal OK</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Finish Surgery Report Modal */}
      <Modal
        open={Boolean(finishTarget)}
        title="Laporan Operasi & Penyelesaian"
        subtitle="Menyelesaikan tindakan dan mencatat riwayat operasi ke OpenEMR patient_issues."
        onClose={() => setFinishTarget(null)}
      >
        {finishTarget && (
          <form onSubmit={handleFinishSubmit} className="space-y-4">
            <div className="text-xs text-slate-700">
              Tindakan: <strong>{finishTarget.jenis_operasi}</strong> ({finishTarget.pasien_nama})
            </div>
            <div>
              <label htmlFor="op-laporan" className="mb-1 block text-xs font-medium text-slate-700">
                Laporan Operasi *
              </label>
              <textarea
                id="op-laporan"
                required
                rows={3}
                value={laporan}
                onChange={(e) => setLaporan(e.target.value)}
                placeholder="Ringkasan temuan intraoperatif, perdarahan, penjahitan, dan kondisi pasca operasi..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setFinishTarget(null)}
                className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
              >
                Selesaikan Operasi
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Cancel Surgery Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        title="Batalkan Jadwal Operasi"
        subtitle="Pembatalan wajib menyertakan alasan klinis atau administratif."
        onClose={() => setCancelTarget(null)}
      >
        {cancelTarget && (
          <form onSubmit={handleCancelSubmit} className="space-y-4">
            <div>
              <label htmlFor="op-alasan" className="mb-1 block text-xs font-medium text-slate-700">
                Alasan Pembatalan (min. 5 karakter) *
              </label>
              <textarea
                id="op-alasan"
                required
                rows={2}
                value={alasanBatal}
                onChange={(e) => setAlasanBatal(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Tutup
              </button>
              <button
                type="submit"
                className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
              >
                Batalkan Jadwal
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
