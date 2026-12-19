import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  Plus,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatShortDate, formatTime } from '../lib/clinicMath';
import { TRIAGE_LABELS, calculateTriageSuggestion } from '../lib/clinicRules';
import type {
  IgdDisposition,
  IgdTriageRecord,
  Patient,
  StaffUser,
  TriageCategory,
} from '../types/clinic';
import { Modal } from './Modal';

interface IgdViewProps {
  patients: Patient[];
  activeClinician?: StaffUser;
  onOpenPatientChart: (patientId: number) => void;
  onOpenEncounter: (encounterId: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const CATEGORY_STYLES: Record<TriageCategory, { label: string; cls: string }> = {
  merah: { label: 'Merah (P1)', cls: 'text-red-700 font-semibold' },
  kuning: { label: 'Kuning (P2)', cls: 'text-amber-700 font-semibold' },
  hijau: { label: 'Hijau (P3)', cls: 'text-emerald-700 font-medium' },
  hitam: { label: 'Hitam (P0)', cls: 'text-slate-700 font-semibold' },
};

const DISPOSITION_OPTIONS: IgdDisposition[] = [
  'Ditangani IGD',
  'Rawat Jalan',
  'Transfer Rawat Inap',
  'Rujuk Ruang Operasi',
  'Pulang',
];

export function IgdView({
  patients,
  activeClinician,
  onOpenPatientChart,
  onOpenEncounter,
  onNotify,
}: IgdViewProps) {
  const [cases, setCases] = useState<IgdTriageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('Ditangani IGD');
  const [modalOpen, setModalOpen] = useState(false);

  // Triage form state
  const [patientId, setPatientId] = useState<string>(patients[0] ? String(patients[0].id) : '');
  const [keluhan, setKeluhan] = useState('');
  const [tindakanAwal, setTindakanAwal] = useState('');
  const [tekananDarah, setTekananDarah] = useState('120/80');
  const [nadi, setNadi] = useState('84');
  const [suhu, setSuhu] = useState('36.8');
  const [spo2, setSpo2] = useState('98');
  const [gcs, setGcs] = useState('15');
  const [penentuKlinis, setPenentuKlinis] = useState(activeClinician?.name ?? 'Ns. Dewi Lestari');
  const [selectedCategory, setSelectedCategory] = useState<TriageCategory | ''>('');
  const [alasanOverride, setAlasanOverride] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (activeClinician?.name) setPenentuKlinis(activeClinician.name);
  }, [activeClinician]);

  const loadIgd = useCallback(async () => {
    setLoading(true);
    try {
      const res = await clinicApi.listIgdCases(statusFilter === 'all' ? undefined : statusFilter);
      setCases(res.data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat data triase IGD.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, onNotify]);

  useEffect(() => {
    void loadIgd();
  }, [loadIgd]);

  // Live deterministic BVA-1 triage preview
  const liveSuggestion = useMemo(() => {
    const bpMatch = /^(\d{2,3})\/(\d{2,3})$/.exec(tekananDarah.trim());
    const nadiNum = Number(nadi);
    if (!bpMatch || !Number.isFinite(nadiNum)) return null;
    const spo2Val = spo2.trim() === '' ? null : Number(spo2);
    const gcsVal = gcs.trim() === '' ? null : Number(gcs);
    return calculateTriageSuggestion({
      spo2: Number.isFinite(spo2Val as number) ? spo2Val : null,
      gcs: Number.isFinite(gcsVal as number) ? gcsVal : null,
      nadi: nadiNum,
      sistolik: Number(bpMatch[1]),
    });
  }, [tekananDarah, nadi, spo2, gcs]);

  const effectiveCategory: TriageCategory | null =
    selectedCategory !== '' ? selectedCategory : liveSuggestion?.kategori ?? null;
  const isOverride =
    Boolean(liveSuggestion?.kategori) &&
    Boolean(effectiveCategory) &&
    effectiveCategory !== liveSuggestion?.kategori;

  const handleCreateTriage = async (e: FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      onNotify('Pilih pasien terlebih dahulu.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await clinicApi.createIgdCase({
        id_pasien: Number(patientId),
        keluhan_utama: keluhan.trim(),
        penentu_klinis: penentuKlinis.trim(),
        tindakan_awal: tindakanAwal.trim(),
        tekanan_darah: tekananDarah.trim(),
        frekuensi_nadi: Number(nadi),
        suhu_tubuh: suhu.trim() === '' ? null : Number(suhu),
        spo2: spo2.trim() === '' ? null : Number(spo2),
        skor_gcs: gcs.trim() === '' ? null : Number(gcs),
        kategori_triase: selectedCategory === '' ? null : selectedCategory,
        alasan_override: isOverride ? alasanOverride.trim() : null,
      });
      onNotify(res.message, 'success');
      setModalOpen(false);
      setKeluhan('');
      setTindakanAwal('');
      setSelectedCategory('');
      setAlasanOverride('');
      await loadIgd();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan triase IGD.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDispositionChange = async (id: number, nextDisp: IgdDisposition) => {
    setBusyId(id);
    try {
      const res = await clinicApi.updateIgdDisposition(id, nextDisp);
      onNotify(res.message, 'success');
      await loadIgd();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui disposisi IGD.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(
    () => ({
      total: cases.length,
      merah: cases.filter((c) => c.kategori === 'merah').length,
      kuning: cases.filter((c) => c.kategori === 'kuning').length,
      hijau: cases.filter((c) => c.kategori === 'hijau').length,
    }),
    [cases],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Pelayanan Medis · Instalasi Gawat Darurat &amp; BVA-1 Triase
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            IGD &amp; Triase Darurat
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!patientId && patients[0]) setPatientId(String(patients[0].id));
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Catat Triase IGD</span>
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Total Kasus Ditampilkan</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {counts.total}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Merah (Resusitasi P1)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-red-700">
            {counts.merah}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Kuning (Urgen P2)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {counts.kuning}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Hijau (Non Urgen P3)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {counts.hijau}
          </p>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1">
          {[
            { value: 'Ditangani IGD', label: 'Aktif di IGD' },
            { value: 'all', label: 'Semua Kasus' },
            { value: 'Transfer Rawat Inap', label: 'Transfer Rawat Inap' },
            { value: 'Rujuk Ruang Operasi', label: 'Rujuk Operasi' },
            { value: 'Pulang', label: 'Pulang' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === opt.value
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* IGD Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[880px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="px-4 py-3">Prioritas &amp; Waktu</th>
              <th className="px-4 py-3">Pasien</th>
              <th className="px-4 py-3">Tanda Vital</th>
              <th className="px-4 py-3">Keluhan &amp; Tindakan Awal</th>
              <th className="px-4 py-3">Disposisi</th>
              <th className="px-4 py-3 text-right">Rekam Medis</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                  Memuat daftar kasus IGD...
                </td>
              </tr>
            ) : cases.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-500">
                  Tidak ada kasus IGD pada filter ini.
                </td>
              </tr>
            ) : (
              cases.map((item) => {
                const catStyle = CATEGORY_STYLES[item.kategori];
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className={`text-xs ${catStyle.cls}`}>{catStyle.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {formatShortDate(item.waktu_triase)} {formatTime(item.waktu_triase)}
                      </div>
                      {item.peringatan_kritis && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-red-700">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          <span>Vital Kritis</span>
                        </div>
                      )}
                      {item.override && (
                        <div className="mt-0.5 text-[11px] text-amber-700">
                          Override (Saran: {item.kategori_saran})
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenPatientChart(item.patient_id)}
                        className="font-medium text-slate-900 hover:text-teal-700 hover:underline text-left"
                      >
                        {item.patient
                          ? `${item.patient.first_name} ${item.patient.last_name}`
                          : `Pasien #${item.patient_id}`}
                      </button>
                      <div className="mt-0.5 font-mono text-xs text-slate-500">
                        {item.patient?.mrn ?? '—'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Penentu: {item.penentu_klinis}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap font-mono text-xs text-slate-800">
                      <div>TD {item.vital.tekanan_darah} mmHg</div>
                      <div>
                        Nadi {item.vital.nadi}/m · SpO2 {item.vital.spo2 ?? '—'}%
                      </div>
                      <div className="text-slate-500">
                        GCS {item.vital.gcs ?? '—'} · Suhu {item.vital.suhu ?? '—'}°C
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3 align-top text-xs">
                      <div className="font-medium text-slate-900">{item.keluhan_utama}</div>
                      {item.tindakan_awal && (
                        <div className="mt-1 text-slate-600">{item.tindakan_awal}</div>
                      )}
                      {item.alasan_override && (
                        <div className="mt-1 text-amber-800">
                          Alasan override: {item.alasan_override}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      {item.status_lanjut === 'Ditangani IGD' ? (
                        <select
                          aria-label={`Disposisi pasien ${item.patient?.first_name ?? ''}`}
                          disabled={busyId === item.id}
                          value={item.status_lanjut}
                          onChange={(e) =>
                            void handleDispositionChange(item.id, e.target.value as IgdDisposition)
                          }
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
                        >
                          {DISPOSITION_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-slate-700">
                          {item.status_lanjut}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenEncounter(item.encounter_id)}
                        className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100"
                      >
                        <span>Chart Encounter</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create Triage Modal */}
      <Modal
        open={modalOpen}
        title="Catat Triase IGD (Aturan BVA-1)"
        subtitle="Sistem menghitung saran triase dari parameter vital; klinisi menetapkan keputusan akhir dan wajib mengisi alasan bila melakukan override."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreateTriage} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="igd-patient" className="mb-1 block text-xs font-medium text-slate-700">
                Pasien *
              </label>
              <select
                id="igd-patient"
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="">Pilih pasien...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name} ({p.mrn})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="igd-penentu" className="mb-1 block text-xs font-medium text-slate-700">
                Penentu Klinis *
              </label>
              <input
                id="igd-penentu"
                required
                value={penentuKlinis}
                onChange={(e) => setPenentuKlinis(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label htmlFor="igd-bp" className="mb-1 block text-xs font-medium text-slate-700">
                TD (mmHg) *
              </label>
              <input
                id="igd-bp"
                required
                value={tekananDarah}
                onChange={(e) => setTekananDarah(e.target.value)}
                placeholder="120/80"
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="igd-nadi" className="mb-1 block text-xs font-medium text-slate-700">
                Nadi (/mnt) *
              </label>
              <input
                id="igd-nadi"
                type="number"
                required
                value={nadi}
                onChange={(e) => setNadi(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="igd-spo2" className="mb-1 block text-xs font-medium text-slate-700">
                SpO2 (%)
              </label>
              <input
                id="igd-spo2"
                type="number"
                value={spo2}
                onChange={(e) => setSpo2(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="igd-gcs" className="mb-1 block text-xs font-medium text-slate-700">
                GCS (3–15)
              </label>
              <input
                id="igd-gcs"
                type="number"
                min={3}
                max={15}
                value={gcs}
                onChange={(e) => setGcs(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="igd-suhu" className="mb-1 block text-xs font-medium text-slate-700">
                Suhu (°C)
              </label>
              <input
                id="igd-suhu"
                type="number"
                step="0.1"
                value={suhu}
                onChange={(e) => setSuhu(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* BVA-1 Live Recommendation Banner */}
          <div
            className={`rounded-md border p-3.5 text-xs ${
              liveSuggestion?.warning
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-slate-200 bg-slate-50 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                {liveSuggestion?.warning ? (
                  <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden="true" />
                ) : (
                  <Stethoscope className="h-4 w-4 text-teal-700" aria-hidden="true" />
                )}
                <span>
                  Saran Triase Sistem:{' '}
                  {liveSuggestion?.kategori
                    ? TRIAGE_LABELS[liveSuggestion.kategori]
                    : 'Penilaian Manual Diperlukan (SpO2/GCS belum lengkap)'}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="igd-kategori" className="mb-1 block text-xs font-medium text-slate-700">
              Keputusan Akhir Kategori Triase
            </label>
            <select
              id="igd-kategori"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as TriageCategory | '')}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="">
                Ikuti saran sistem (
                {liveSuggestion?.kategori ? TRIAGE_LABELS[liveSuggestion.kategori] : 'Pilih manual'}
                )
              </option>
              <option value="merah">{TRIAGE_LABELS.merah}</option>
              <option value="kuning">{TRIAGE_LABELS.kuning}</option>
              <option value="hijau">{TRIAGE_LABELS.hijau}</option>
              <option value="hitam">{TRIAGE_LABELS.hitam}</option>
            </select>
          </div>

          {isOverride && (
            <div>
              <label htmlFor="igd-override" className="mb-1 block text-xs font-medium text-amber-800">
                Alasan Override Triase (Wajib min. 5 karakter) *
              </label>
              <textarea
                id="igd-override"
                required
                rows={2}
                value={alasanOverride}
                onChange={(e) => setAlasanOverride(e.target.value)}
                placeholder="Jelaskan pertimbangan klinis mengubah kategori dari saran sistem..."
                className="w-full rounded-md border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="igd-keluhan" className="mb-1 block text-xs font-medium text-slate-700">
              Keluhan Utama *
            </label>
            <textarea
              id="igd-keluhan"
              required
              rows={2}
              value={keluhan}
              onChange={(e) => setKeluhan(e.target.value)}
              placeholder="Nyeri dada, sesak napas, trauma..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="igd-tindakan" className="mb-1 block text-xs font-medium text-slate-700">
              Tindakan Stabilisasi Awal
            </label>
            <input
              id="igd-tindakan"
              value={tindakanAwal}
              onChange={(e) => setTindakanAwal(e.target.value)}
              placeholder="Pemasangan O2, infus RL, EKG..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
              <span>Simpan Triase &amp; Buka Encounter</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
