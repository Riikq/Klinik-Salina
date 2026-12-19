import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Pill,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatCurrency, formatTime } from '../lib/clinicMath';
import type {
  Department,
  MedicationCatalogItem,
  QueueEntry,
  QueueStatus,
} from '../types/clinic';
import { Modal } from './Modal';

interface RawatJalanViewProps {
  queues: QueueEntry[];
  departments: Department[];
  medications: MedicationCatalogItem[];
  activeProviderId: number;
  onRefreshQueues: () => Promise<void>;
  onOpenEncounter: (encounterId: number) => void;
  onOpenPatientChart: (patientId: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const STATUS_META: Record<QueueStatus, { label: string; cls: string }> = {
  waiting: { label: 'Menunggu Poli', cls: 'text-slate-600' },
  called: { label: 'Dipanggil', cls: 'text-amber-700 font-semibold' },
  in_consultation: { label: 'Sedang Diperiksa', cls: 'text-teal-700 font-semibold' },
  completed: { label: 'Selesai', cls: 'text-emerald-700' },
  cancelled: { label: 'Dibatalkan', cls: 'text-slate-400' },
  no_show: { label: 'Tidak Hadir', cls: 'text-red-700' },
};

export function RawatJalanView({
  queues,
  departments,
  medications,
  activeProviderId,
  onRefreshQueues,
  onOpenEncounter,
  onOpenPatientChart,
  onNotify,
}: RawatJalanViewProps) {
  const [deptFilter, setDeptFilter] = useState<number | 'all'>('all');
  const [busyId, setBusyId] = useState<number | null>(null);

  // Selesaikan Pemeriksaan Rawat Jalan modal (Tree 3 RawatJalanController@selesai -> OpenEMR sync)
  const [completingEntry, setCompletingEntry] = useState<QueueEntry | null>(null);
  const [anamnesis, setAnamnesis] = useState('');
  const [diagKode, setDiagKode] = useState('');
  const [diagNama, setDiagNama] = useState('');
  const [tindakan, setTindakan] = useState('Konsultasi medis & terapi farmakologis');
  const [tarif, setTarif] = useState('150000');
  const [td, setTd] = useState('120/80');
  const [nadi, setNadi] = useState('80');
  const [suhu, setSuhu] = useState('36.8');
  const [spo2, setSpo2] = useState('98');
  const [resepLines, setResepLines] = useState<
    Array<{ id_medication: number; dosis: string; frekuensi: string; jumlah: number }>
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [icdLoading, setIcdLoading] = useState(false);
  const [icdSuggestions, setIcdSuggestions] = useState<
    Array<{ code: string; description: string }>
  >([]);

  const poliQueues = useMemo(() => {
    return queues.filter((q) => {
      if (q.status === 'cancelled') return false;
      if (q.pendaftaran?.status_pendaftaran === 'menunggu') return false;
      if (deptFilter !== 'all' && q.department_id !== deptFilter) return false;
      return true;
    });
  }, [queues, deptFilter]);

  const handleMulaiPeriksa = async (entry: QueueEntry) => {
    setBusyId(entry.id);
    try {
      await clinicApi.updateQueueStatus(entry.id, 'in_consultation');
      await onRefreshQueues();
      onNotify(`Pasien ${entry.queue_code} masuk ruang periksa.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memulai pemeriksaan.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenCompleteModal = (entry: QueueEntry) => {
    setCompletingEntry(entry);
    setAnamnesis(entry.visit_reason || '');
    setDiagKode('');
    setDiagNama('');
    setTindakan('Konsultasi medis rawat jalan');
    setTarif('150000');
    setIcdSuggestions([]);
    setResepLines(
      medications[0]
        ? [
            {
              id_medication: medications[0].id,
              dosis: medications[0].kekuatan_obat,
              frekuensi: '3 kali sehari sesudah makan',
              jumlah: 10,
            },
          ]
        : [],
    );
  };

  const handleSuggestIcd = async () => {
    if (!anamnesis.trim()) {
      onNotify('Isi keluhan/anamnesis terlebih dahulu untuk saran ICD-10.', 'error');
      return;
    }
    setIcdLoading(true);
    try {
      const res = await clinicApi.aiSuggestIcd10(anamnesis.trim());
      setIcdSuggestions(res.suggestions.map((s) => ({ code: s.code, description: s.description })));
      if (res.suggestions[0]) {
        setDiagKode(res.suggestions[0].code);
        setDiagNama(res.suggestions[0].description);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Saran ICD-10 tidak tersedia.', 'error');
    } finally {
      setIcdLoading(false);
    }
  };

  const handleSubmitComplete = async (e: FormEvent) => {
    e.preventDefault();
    if (!completingEntry) return;
    setSubmitting(true);
    try {
      const res = await clinicApi.completeRawatJalan(completingEntry.id, {
        anamnesis_keluhan: anamnesis.trim(),
        diagnosis_kode: diagKode.trim().toUpperCase(),
        diagnosis_nama: diagNama.trim(),
        tindakan_medis: tindakan.trim() || null,
        tarif: Number(tarif) || 0,
        tekanan_darah: td.trim() || null,
        frekuensi_nadi: nadi ? Number(nadi) : null,
        suhu_tubuh: suhu ? Number(suhu) : null,
        spo2: spo2 ? Number(spo2) : null,
        resep: resepLines,
      });
      onNotify(res.message, 'success');
      setCompletingEntry(null);
      await onRefreshQueues();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyelesaikan pemeriksaan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenFullChart = async (entry: QueueEntry) => {
    if (entry.encounter_id) {
      onOpenEncounter(entry.encounter_id);
      return;
    }
    setBusyId(entry.id);
    try {
      const res = await clinicApi.createEncounter({
        patient_id: entry.patient_id,
        queue_id: entry.id,
        department_id: entry.department_id,
        provider_id: entry.doctor_id ?? activeProviderId,
        reason: entry.visit_reason,
      });
      await onRefreshQueues();
      onOpenEncounter(res.data.id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuka rekam medis.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Pelayanan Medis · Pemeriksaan Dokter &amp; Sinkronisasi Rekam Medis OpenEMR
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Poliklinik Rawat Jalan
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setDeptFilter('all')}
            className={`rounded px-3 py-1.5 text-xs font-medium ${
              deptFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Semua Poli
          </button>
          {departments.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDeptFilter(d.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium ${
                deptFilter === d.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {d.name}
            </button>
          ))}
        </div>
      </div>

      {/* Patient Queue Cards / Table for Doctor */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[840px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="px-4 py-3">Antrean</th>
              <th className="px-4 py-3">Pasien</th>
              <th className="px-4 py-3">Poli &amp; Dokter</th>
              <th className="px-4 py-3">Keluhan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi Klinis</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {poliQueues.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-500">
                  Belum ada pasien yang sudah check-in pada filter poliklinik ini.
                </td>
              </tr>
            ) : (
              poliQueues.map((entry) => {
                const st = STATUS_META[entry.status];
                const isBusy = busyId === entry.id;
                return (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="font-mono text-sm font-semibold text-slate-900">
                        {entry.queue_code}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        Check-in {formatTime(entry.created_at)}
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
                      <div className="font-mono text-xs text-slate-500">
                        {entry.patient?.mrn ?? '—'} ·{' '}
                        {entry.patient?.insurance_provider || 'Umum'}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="text-slate-800">{entry.department?.name}</div>
                      <div className="text-xs text-slate-500">{entry.doctor?.name ?? 'Dokter'}</div>
                    </td>
                    <td className="max-w-xs px-4 py-3 align-top text-xs text-slate-700">
                      {entry.visit_reason || 'Konsultasi rawat jalan'}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <span className={`text-xs ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {(entry.status === 'waiting' || entry.status === 'called') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleMulaiPeriksa(entry)}
                            className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                          >
                            Mulai Periksa
                          </button>
                        )}
                        {entry.status === 'in_consultation' && (
                          <button
                            type="button"
                            onClick={() => handleOpenCompleteModal(entry)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Selesaikan &amp; Simpan RM</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleOpenFullChart(entry)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <span>Chart OpenEMR</span>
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

      {/* Selesaikan Pemeriksaan Rawat Jalan Modal */}
      <Modal
        open={Boolean(completingEntry)}
        title="Selesaikan Pemeriksaan Rawat Jalan"
        subtitle="Mencatat tanda vital, diagnosis ICD-10, catatan SOAP, resep obat, dan tarif layanan langsung ke Rekam Medis OpenEMR."
        onClose={() => setCompletingEntry(null)}
      >
        {completingEntry && (
          <form onSubmit={handleSubmitComplete} className="space-y-4">
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              <span className="font-semibold text-slate-900">
                {completingEntry.patient?.first_name} {completingEntry.patient?.last_name}
              </span>{' '}
              · <span className="font-mono">{completingEntry.queue_code}</span> ·{' '}
              {completingEntry.department?.name}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="rj-anamnesis" className="text-xs font-medium text-slate-700">
                  Anamnesis &amp; Keluhan Klinis *
                </label>
                <button
                  type="button"
                  disabled={icdLoading}
                  onClick={() => void handleSuggestIcd()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
                >
                  {icdLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>Saran ICD-10</span>
                </button>
              </div>
              <textarea
                id="rj-anamnesis"
                required
                rows={2}
                value={anamnesis}
                onChange={(e) => setAnamnesis(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
              {icdSuggestions.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
                  {icdSuggestions.map((s) => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => {
                        setDiagKode(s.code);
                        setDiagNama(s.description);
                      }}
                      className="rounded border border-teal-200 bg-teal-50/70 px-2 py-0.5 text-teal-800 hover:bg-teal-100"
                    >
                      <span className="font-mono font-semibold">{s.code}</span> · {s.description}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="rj-icd" className="mb-1 block text-xs font-medium text-slate-700">
                  Kode ICD-10 *
                </label>
                <input
                  id="rj-icd"
                  required
                  value={diagKode}
                  onChange={(e) => setDiagKode(e.target.value)}
                  placeholder="J06.9"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rj-diagnama" className="mb-1 block text-xs font-medium text-slate-700">
                  Nama Diagnosis *
                </label>
                <input
                  id="rj-diagnama"
                  required
                  value={diagNama}
                  onChange={(e) => setDiagNama(e.target.value)}
                  placeholder="Infeksi Saluran Pernapasan Akut"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="rj-td" className="mb-1 block text-xs font-medium text-slate-700">
                  TD
                </label>
                <input
                  id="rj-td"
                  value={td}
                  onChange={(e) => setTd(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="rj-nadi" className="mb-1 block text-xs font-medium text-slate-700">
                  Nadi
                </label>
                <input
                  id="rj-nadi"
                  type="number"
                  value={nadi}
                  onChange={(e) => setNadi(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="rj-suhu" className="mb-1 block text-xs font-medium text-slate-700">
                  Suhu (°C)
                </label>
                <input
                  id="rj-suhu"
                  type="number"
                  step="0.1"
                  value={suhu}
                  onChange={(e) => setSuhu(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="rj-spo2" className="mb-1 block text-xs font-medium text-slate-700">
                  SpO2 (%)
                </label>
                <input
                  id="rj-spo2"
                  type="number"
                  value={spo2}
                  onChange={(e) => setSpo2(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="rj-tindakan" className="mb-1 block text-xs font-medium text-slate-700">
                  Tindakan &amp; Rencana Terapi
                </label>
                <input
                  id="rj-tindakan"
                  value={tindakan}
                  onChange={(e) => setTindakan(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="rj-tarif" className="mb-1 block text-xs font-medium text-slate-700">
                  Tarif Konsultasi (Rp) *
                </label>
                <input
                  id="rj-tarif"
                  type="number"
                  min={0}
                  required
                  value={tarif}
                  onChange={(e) => setTarif(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                />
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {formatCurrency(Number(tarif) || 0)}
                </p>
              </div>
            </div>

            {/* Resep Obat */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <Pill className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  <span>Resep Obat</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!medications[0]) return;
                    setResepLines((prev) => [
                      ...prev,
                      {
                        id_medication: medications[0].id,
                        dosis: medications[0].kekuatan_obat,
                        frekuensi: '3 kali sehari',
                        jumlah: 10,
                      },
                    ]);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>Tambah Obat</span>
                </button>
              </div>

              {resepLines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    aria-label="Pilih obat"
                    value={line.id_medication}
                    onChange={(e) => {
                      const med = medications.find((m) => m.id === Number(e.target.value));
                      setResepLines((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                id_medication: Number(e.target.value),
                                dosis: med?.kekuatan_obat ?? item.dosis,
                              }
                            : item,
                        ),
                      );
                    }}
                    className="col-span-5 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    {medications.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama_obat} ({m.kekuatan_obat})
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Aturan pakai"
                    value={line.frekuensi}
                    onChange={(e) =>
                      setResepLines((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, frekuensi: e.target.value } : item)),
                      )
                    }
                    className="col-span-4 rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                  <input
                    aria-label="Jumlah"
                    type="number"
                    min={1}
                    value={line.jumlah}
                    onChange={(e) =>
                      setResepLines((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, jumlah: Math.max(1, Number(e.target.value)) } : item,
                        ),
                      )
                    }
                    className="col-span-2 rounded border border-slate-300 px-2 py-1.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    aria-label="Hapus baris resep"
                    onClick={() => setResepLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-slate-400 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setCompletingEntry(null)}
                className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Selesaikan &amp; Sinkron ke OpenEMR</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
