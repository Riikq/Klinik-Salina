import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import {
  calculateBmi,
  calculateFeeSheetSummary,
  calculateLineTotal,
  classifyBmi,
  formatCurrency,
  formatShortDate,
  formatTime,
} from '../lib/clinicMath';
import type {
  ClinicAiReviewResult,
  Encounter,
  Icd10Suggestion,
  MedicalService,
} from '../types/clinic';
import { GeminiPanel } from './GeminiPanel';

interface EncounterViewProps {
  encounterId: number;
  servicesCatalog: MedicalService[];
  activeProviderId: number;
  backLabel?: string;
  onBack: () => void;
  onOpenPatientChart: (patientId: number) => void;
  onQueueChanged: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

type EncounterTab = 'vitals' | 'soap' | 'rx' | 'fees';

export function EncounterView({
  encounterId,
  servicesCatalog,
  activeProviderId,
  backLabel = 'Kembali ke Papan Antrean',
  onBack,
  onOpenPatientChart,
  onQueueChanged,
  onNotify,
}: EncounterViewProps) {
  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<EncounterTab>('vitals');
  const [closing, setClosing] = useState(false);

  // Vitals form
  const [vitalsForm, setVitalsForm] = useState({
    bps: '',
    bpd: '',
    pulse: '',
    respiration: '',
    temperature: '',
    temp_method: 'Timpanik',
    oxygen_saturation: '',
    weight_kg: '',
    height_cm: '',
    notes: '',
  });
  const [savingVitals, setSavingVitals] = useState(false);

  // SOAP form
  const [soapForm, setSoapForm] = useState({
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
    icd10_code: '',
  });
  const [savingSoap, setSavingSoap] = useState(false);
  const [icdLoading, setIcdLoading] = useState(false);
  const [icdSuggestions, setIcdSuggestions] = useState<Icd10Suggestion[]>([]);

  // Prescription form
  const [rxForm, setRxForm] = useState({
    drug_name: '',
    dosage: '',
    form: 'Tablet',
    route: 'Oral',
    frequency: '',
    quantity: '10',
    refills: '0',
    instructions: '',
  });
  const [savingRx, setSavingRx] = useState(false);

  // Fee sheet form
  const activeServices = useMemo(
    () => servicesCatalog.filter((s) => s.is_active),
    [servicesCatalog],
  );
  const [feeServiceId, setFeeServiceId] = useState('');
  const [feeQty, setFeeQty] = useState('1');
  const [feeDiscount, setFeeDiscount] = useState('0');
  const [feeNotes, setFeeNotes] = useState('');
  const [savingFee, setSavingFee] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);

  // Gemini clinical reasoning
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<ClinicAiReviewResult | null>(null);

  const loadEncounter = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await clinicApi.getEncounter(encounterId);
      setEncounter(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat kunjungan.');
    } finally {
      setLoading(false);
    }
  }, [encounterId]);

  useEffect(() => {
    void loadEncounter();
  }, [loadEncounter]);

  useEffect(() => {
    if (!feeServiceId && activeServices[0]) {
      setFeeServiceId(String(activeServices[0].id));
    }
  }, [activeServices, feeServiceId]);

  const previewBmi = calculateBmi(
    vitalsForm.weight_kg ? Number(vitalsForm.weight_kg) : null,
    vitalsForm.height_cm ? Number(vitalsForm.height_cm) : null,
  );

  const selectedFeeService = activeServices.find((s) => s.id === Number(feeServiceId));
  const previewFeeTotal = selectedFeeService
    ? calculateLineTotal(
        selectedFeeService.price,
        Number(feeQty) || 1,
        Number(feeDiscount) || 0,
      )
    : 0;

  const feeSummary = useMemo(
    () => calculateFeeSheetSummary(encounter?.encounter_services ?? []),
    [encounter?.encounter_services],
  );

  const handleSaveVitals = async (e: FormEvent) => {
    e.preventDefault();
    setSavingVitals(true);
    try {
      await clinicApi.addVitals(encounterId, {
        recorded_by: activeProviderId,
        bps: vitalsForm.bps ? Number(vitalsForm.bps) : null,
        bpd: vitalsForm.bpd ? Number(vitalsForm.bpd) : null,
        pulse: vitalsForm.pulse ? Number(vitalsForm.pulse) : null,
        respiration: vitalsForm.respiration ? Number(vitalsForm.respiration) : null,
        temperature: vitalsForm.temperature ? Number(vitalsForm.temperature) : null,
        temp_method: vitalsForm.temp_method || null,
        oxygen_saturation: vitalsForm.oxygen_saturation
          ? Number(vitalsForm.oxygen_saturation)
          : null,
        weight_kg: vitalsForm.weight_kg ? Number(vitalsForm.weight_kg) : null,
        height_cm: vitalsForm.height_cm ? Number(vitalsForm.height_cm) : null,
        notes: vitalsForm.notes.trim() || null,
      });
      await loadEncounter();
      setVitalsForm({
        bps: '',
        bpd: '',
        pulse: '',
        respiration: '',
        temperature: '',
        temp_method: 'Timpanik',
        oxygen_saturation: '',
        weight_kg: '',
        height_cm: '',
        notes: '',
      });
      onNotify('Tanda vital tercatat beserta perhitungan IMT otomatis.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan tanda vital.', 'error');
    } finally {
      setSavingVitals(false);
    }
  };

  const handleSaveSoap = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSoap(true);
    try {
      await clinicApi.addSoapNote(encounterId, {
        provider_id: activeProviderId,
        subjective: soapForm.subjective.trim() || null,
        objective: soapForm.objective.trim() || null,
        assessment: soapForm.assessment.trim() || null,
        plan: soapForm.plan.trim() || null,
        icd10_code: soapForm.icd10_code.trim() || null,
      });
      await loadEncounter();
      setSoapForm({ subjective: '', objective: '', assessment: '', plan: '', icd10_code: '' });
      setIcdSuggestions([]);
      onNotify('Catatan SOAP tersimpan ke kunjungan.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan catatan SOAP.', 'error');
    } finally {
      setSavingSoap(false);
    }
  };

  const handleSuggestIcd10 = async () => {
    const text = [soapForm.subjective, soapForm.objective, soapForm.assessment, soapForm.plan]
      .filter(Boolean)
      .join('\n')
      .trim() || encounter?.reason || '';
    if (!text) {
      onNotify('Isi teks asesmen SOAP atau keluhan kunjungan terlebih dahulu.', 'error');
      return;
    }
    setIcdLoading(true);
    try {
      const res = await clinicApi.aiSuggestIcd10(text);
      setIcdSuggestions(res.suggestions);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Pencarian kode ICD-10 tidak tersedia.', 'error');
    } finally {
      setIcdLoading(false);
    }
  };

  const handleSaveRx = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRx(true);
    try {
      await clinicApi.addPrescription(encounterId, {
        provider_id: activeProviderId,
        drug_name: rxForm.drug_name.trim(),
        dosage: rxForm.dosage.trim(),
        form: rxForm.form || null,
        route: rxForm.route || null,
        frequency: rxForm.frequency.trim(),
        quantity: Number(rxForm.quantity) || 1,
        refills: Number(rxForm.refills) || 0,
        instructions: rxForm.instructions.trim() || null,
      });
      await loadEncounter();
      setRxForm({
        drug_name: '',
        dosage: '',
        form: 'Tablet',
        route: 'Oral',
        frequency: '',
        quantity: '10',
        refills: '0',
        instructions: '',
      });
      onNotify('Resep obat ditambahkan.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan resep.', 'error');
    } finally {
      setSavingRx(false);
    }
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    if (!feeServiceId) return;
    setSavingFee(true);
    try {
      await clinicApi.addEncounterService(encounterId, {
        medical_service_id: Number(feeServiceId),
        provider_id: activeProviderId,
        quantity: Math.max(1, Number(feeQty) || 1),
        discount: Math.max(0, Number(feeDiscount) || 0),
        clinical_notes: feeNotes.trim() || null,
      });
      await loadEncounter();
      setFeeQty('1');
      setFeeDiscount('0');
      setFeeNotes('');
      onNotify('Layanan ditambahkan ke lembar biaya.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menambahkan layanan.', 'error');
    } finally {
      setSavingFee(false);
    }
  };

  const handleRemoveService = async (itemId: number) => {
    try {
      await clinicApi.deleteEncounterService(itemId);
      await loadEncounter();
      onNotify('Layanan dihapus dari lembar biaya.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Tidak dapat menghapus layanan.', 'error');
    }
  };

  const handleMarkPaid = async () => {
    setMarkingPaid(true);
    try {
      const res = await clinicApi.markEncounterServicesPaid(encounterId);
      await loadEncounter();
      onNotify(res.message, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui status pembayaran.', 'error');
    } finally {
      setMarkingPaid(false);
    }
  };

  const handleCloseEncounter = async () => {
    setClosing(true);
    try {
      const res = await clinicApi.closeEncounter(encounterId);
      setEncounter(res.data);
      await onQueueChanged();
      onNotify(res.message, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menutup kunjungan.', 'error');
    } finally {
      setClosing(false);
    }
  };

  const handleRunReview = async (question?: string) => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await clinicApi.aiClinicalReview(encounterId, question);
      setAiResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Tinjauan klinis gagal dijalankan.');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-52 animate-pulse rounded bg-slate-200" />
        <div className="h-28 w-full animate-pulse rounded-lg border border-slate-200 bg-white" />
        <div className="h-72 w-full animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !encounter) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {error ?? 'Kunjungan tidak ditemukan.'}
      </div>
    );
  }

  const activeAllergies =
    encounter.patient?.issues?.filter((i) => i.type === 'allergy' && i.is_active) ?? [];
  const isClosed = encounter.status === 'closed';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>

        <div className="flex items-center gap-2.5">
          {encounter.patient && (
            <button
              type="button"
              onClick={() => onOpenPatientChart(encounter.patient!.id)}
              className="rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Rekam Medis Lengkap
            </button>
          )}
          <button
            type="button"
            disabled={isClosed || closing}
            onClick={handleCloseEncounter}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-600 whitespace-nowrap shrink-0"
          >
            {closing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isClosed ? 'Kunjungan Selesai' : 'Tutup Kunjungan'}</span>
          </button>
        </div>
      </div>

      {/* Encounter Header */}
      <section className="rounded-lg border border-slate-200 bg-white px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-800">
                {encounter.encounter_number}
              </span>
              <span aria-hidden="true">·</span>
              <span>{encounter.department?.name ?? '—'}</span>
              <span aria-hidden="true">·</span>
              <span>{encounter.provider?.name ?? '—'}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isClosed ? 'text-slate-500' : 'font-medium text-teal-700'
                }
              >
                {isClosed ? 'Selesai' : 'Terbuka'}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {encounter.patient
                ? `${encounter.patient.first_name} ${encounter.patient.last_name}`
                : `Pasien #${encounter.patient_id}`}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {encounter.reason || 'Kunjungan klinis rawat jalan'}
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div className="font-mono">{encounter.patient?.mrn ?? '—'}</div>
            <div className="mt-0.5 tabular-nums">
              {formatShortDate(encounter.encounter_date)} {formatTime(encounter.encounter_date)}
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
              Total Biaya: {formatCurrency(feeSummary.grand_total)}
            </div>
          </div>
        </div>

        {activeAllergies.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-red-800">
            <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" aria-hidden="true" />
            <span className="font-semibold">Peringatan alergi:</span>
            <span>
              {activeAllergies
                .map((a) => `${a.title}${a.reaction ? ` — ${a.reaction}` : ''}`)
                .join(' · ')}
            </span>
          </div>
        )}
      </section>

      {/* OpenEMR Section Tabs */}
      <div
        className="flex flex-wrap items-center gap-1 border-b border-slate-200"
        role="tablist"
        aria-label="Bagian pencatatan kunjungan"
      >
        {(
          [
            { id: 'vitals', label: `Tanda Vital (${encounter.vital_signs?.length ?? 0})` },
            { id: 'soap', label: `Catatan SOAP (${encounter.soap_notes?.length ?? 0})` },
            { id: 'rx', label: `Resep Obat (${encounter.prescriptions?.length ?? 0})` },
            { id: 'fees', label: `Lembar Biaya (${encounter.encounter_services?.length ?? 0})` },
          ] as Array<{ id: EncounterTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* VITALS TAB */}
      {tab === 'vitals' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveVitals}
            className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Catat Tanda Vital
              </h2>
              <div className="text-xs text-slate-600 font-mono tabular-nums">
                IMT Otomatis:{' '}
                <span className="font-semibold text-slate-900">
                  {previewBmi !== null ? `${previewBmi} (${classifyBmi(previewBmi)})` : '—'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="vit-bps" className="mb-1 block text-xs text-slate-600">
                  Sistolik (mmHg)
                </label>
                <input
                  id="vit-bps"
                  type="number"
                  min={30}
                  max={300}
                  value={vitalsForm.bps}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, bps: e.target.value })}
                  placeholder="120"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="vit-bpd" className="mb-1 block text-xs text-slate-600">
                  Diastolik (mmHg)
                </label>
                <input
                  id="vit-bpd"
                  type="number"
                  min={20}
                  max={200}
                  value={vitalsForm.bpd}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, bpd: e.target.value })}
                  placeholder="80"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="vit-pulse" className="mb-1 block text-xs text-slate-600">
                  Nadi (x/mnt)
                </label>
                <input
                  id="vit-pulse"
                  type="number"
                  min={20}
                  max={250}
                  value={vitalsForm.pulse}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, pulse: e.target.value })}
                  placeholder="76"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="vit-resp" className="mb-1 block text-xs text-slate-600">
                  Pernapasan (/mnt)
                </label>
                <input
                  id="vit-resp"
                  type="number"
                  min={5}
                  max={80}
                  value={vitalsForm.respiration}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, respiration: e.target.value })}
                  placeholder="16"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="vit-temp" className="mb-1 block text-xs text-slate-600">
                  Suhu (°C)
                </label>
                <input
                  id="vit-temp"
                  type="number"
                  step="0.1"
                  min={30}
                  max={45}
                  value={vitalsForm.temperature}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, temperature: e.target.value })}
                  placeholder="36.8"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="vit-spo2" className="mb-1 block text-xs text-slate-600">
                  SpO2 (%)
                </label>
                <input
                  id="vit-spo2"
                  type="number"
                  min={50}
                  max={100}
                  value={vitalsForm.oxygen_saturation}
                  onChange={(e) =>
                    setVitalsForm({ ...vitalsForm, oxygen_saturation: e.target.value })
                  }
                  placeholder="98"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="vit-weight" className="mb-1 block text-xs text-slate-600">
                  Berat Badan (kg)
                </label>
                <input
                  id="vit-weight"
                  type="number"
                  step="0.1"
                  min={0.5}
                  max={500}
                  value={vitalsForm.weight_kg}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, weight_kg: e.target.value })}
                  placeholder="70"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="vit-height" className="mb-1 block text-xs text-slate-600">
                  Tinggi Badan (cm)
                </label>
                <input
                  id="vit-height"
                  type="number"
                  step="0.1"
                  min={20}
                  max={300}
                  value={vitalsForm.height_cm}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, height_cm: e.target.value })}
                  placeholder="172"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <input
                type="text"
                aria-label="Catatan tanda vital"
                value={vitalsForm.notes}
                onChange={(e) => setVitalsForm({ ...vitalsForm, notes: e.target.value })}
                placeholder="Catatan triase opsional (mis. diukur duduk setelah istirahat 5 menit)"
                className="flex-1 min-w-[220px] rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingVitals}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
              >
                {savingVitals && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>Simpan Tanda Vital</span>
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                  <th className="px-4 py-3">Waktu / Petugas</th>
                  <th className="px-4 py-3 text-right">TD</th>
                  <th className="px-4 py-3 text-right">Nadi</th>
                  <th className="px-4 py-3 text-right">Suhu</th>
                  <th className="px-4 py-3 text-right">SpO2</th>
                  <th className="px-4 py-3 text-right">BB / TB</th>
                  <th className="px-4 py-3 text-right">IMT</th>
                  <th className="px-4 py-3">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(encounter.vital_signs?.length ?? 0) === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      Belum ada tanda vital yang dicatat pada kunjungan ini.
                    </td>
                  </tr>
                ) : (
                  encounter.vital_signs!.map((v) => (
                    <tr key={v.id}>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatTime(v.recorded_at)} · {v.recorder?.name ?? 'Petugas'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {v.bps ?? '—'}/{v.bpd ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {v.pulse ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {v.temperature ? `${v.temperature}°C` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {v.oxygen_saturation ? `${v.oxygen_saturation}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {v.weight_kg ?? '—'}kg / {v.height_cm ?? '—'}cm
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                        {v.bmi ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{v.notes || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SOAP TAB */}
      {tab === 'soap' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveSoap}
            className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Catatan SOAP Baru
              </h2>
              <button
                type="button"
                onClick={handleSuggestIcd10}
                disabled={icdLoading}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 disabled:opacity-60"
              >
                {icdLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Sarankan Kode ICD-10</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="soap-s" className="mb-1 block text-xs font-medium text-slate-700">
                  Subjektif (S)
                </label>
                <textarea
                  id="soap-s"
                  rows={3}
                  value={soapForm.subjective}
                  onChange={(e) => setSoapForm({ ...soapForm, subjective: e.target.value })}
                  placeholder="Anamnesis, riwayat penyakit sekarang, keluhan pasien..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="soap-o" className="mb-1 block text-xs font-medium text-slate-700">
                  Objektif (O)
                </label>
                <textarea
                  id="soap-o"
                  rows={3}
                  value={soapForm.objective}
                  onChange={(e) => setSoapForm({ ...soapForm, objective: e.target.value })}
                  placeholder="Temuan pemeriksaan fisik, evaluasi tanda vital..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="soap-a" className="mb-1 block text-xs font-medium text-slate-700">
                  Asesmen / Diagnosis (A)
                </label>
                <textarea
                  id="soap-a"
                  rows={3}
                  value={soapForm.assessment}
                  onChange={(e) => setSoapForm({ ...soapForm, assessment: e.target.value })}
                  placeholder="Diagnosis kerja dan diagnosis banding..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="soap-p" className="mb-1 block text-xs font-medium text-slate-700">
                  Rencana / Terapi (P)
                </label>
                <textarea
                  id="soap-p"
                  rows={3}
                  value={soapForm.plan}
                  onChange={(e) => setSoapForm({ ...soapForm, plan: e.target.value })}
                  placeholder="Terapi obat, pemeriksaan lab, edukasi, dan kontrol ulang..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {icdSuggestions.length > 0 && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
                <p className="text-xs font-medium text-slate-600">
                  Klik saran kode ICD-10 untuk diterapkan:
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {icdSuggestions.map((s) => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => setSoapForm({ ...soapForm, icd10_code: s.code })}
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:border-teal-500"
                    >
                      <div className="font-mono font-semibold text-teal-800">
                        {s.code} · {s.description}
                      </div>
                      <div className="mt-0.5 text-slate-500">{s.rationale}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <label htmlFor="soap-icd10" className="text-xs font-medium text-slate-700">
                  Kode ICD-10
                </label>
                <input
                  id="soap-icd10"
                  value={soapForm.icd10_code}
                  onChange={(e) => setSoapForm({ ...soapForm, icd10_code: e.target.value })}
                  placeholder="J06.9"
                  className="w-32 rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm uppercase focus:border-teal-600 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingSoap}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingSoap && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>Simpan Catatan SOAP</span>
              </button>
            </div>
          </form>

          <GeminiPanel
            title="Tinjauan Penalaran Klinis"
            description="Analisis mendalam atas alergi obat, diagnosis banding, celah pemeriksaan penunjang, dan kelengkapan kode ICD-10."
            actionLabel="Jalankan Tinjauan Klinis"
            loading={aiLoading}
            error={aiError}
            result={aiResult}
            onRun={(q) => void handleRunReview(q)}
            allowQuestion
          />

          <div className="space-y-3">
            {(encounter.soap_notes ?? []).map((note) => (
              <article
                key={note.id}
                className="rounded-lg border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-800">
                    {note.provider?.name ?? 'Dokter'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatShortDate(note.created_at)} {formatTime(note.created_at)}
                  </span>
                  {note.icd10_code && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-teal-800">
                        ICD-10 {note.icd10_code}
                      </span>
                    </>
                  )}
                </div>
                <dl className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Subjektif (S)</dt>
                    <dd className="mt-0.5 text-slate-800 whitespace-pre-wrap">{note.subjective || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Objektif (O)</dt>
                    <dd className="mt-0.5 text-slate-800 whitespace-pre-wrap">{note.objective || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Asesmen (A)</dt>
                    <dd className="mt-0.5 text-slate-800 whitespace-pre-wrap">{note.assessment || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Rencana (P)</dt>
                    <dd className="mt-0.5 text-slate-800 whitespace-pre-wrap">{note.plan || '—'}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* PRESCRIPTIONS TAB */}
      {tab === 'rx' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveRx}
            className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Tambah Resep Obat
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="rx-drug" className="mb-1 block text-xs text-slate-600">
                  Nama Obat *
                </label>
                <input
                  id="rx-drug"
                  required
                  value={rxForm.drug_name}
                  onChange={(e) => setRxForm({ ...rxForm, drug_name: e.target.value })}
                  placeholder="mis. Azithromycin"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="rx-dosage" className="mb-1 block text-xs text-slate-600">
                  Dosis *
                </label>
                <input
                  id="rx-dosage"
                  required
                  value={rxForm.dosage}
                  onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })}
                  placeholder="500 mg"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="rx-form" className="mb-1 block text-xs text-slate-600">
                  Sediaan
                </label>
                <select
                  id="rx-form"
                  value={rxForm.form}
                  onChange={(e) => setRxForm({ ...rxForm, form: e.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                >
                  <option value="Tablet">Tablet</option>
                  <option value="Kapsul">Kapsul</option>
                  <option value="Sirup">Sirup</option>
                  <option value="Krim">Krim</option>
                  <option value="Tetes">Tetes</option>
                  <option value="Injeksi">Injeksi</option>
                </select>
              </div>
              <div>
                <label htmlFor="rx-freq" className="mb-1 block text-xs text-slate-600">
                  Aturan Pakai *
                </label>
                <input
                  id="rx-freq"
                  required
                  value={rxForm.frequency}
                  onChange={(e) => setRxForm({ ...rxForm, frequency: e.target.value })}
                  placeholder="3 kali sehari sesudah makan"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="rx-qty" className="mb-1 block text-xs text-slate-600">
                    Jumlah *
                  </label>
                  <input
                    id="rx-qty"
                    type="number"
                    min={1}
                    required
                    value={rxForm.quantity}
                    onChange={(e) => setRxForm({ ...rxForm, quantity: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="rx-refills" className="mb-1 block text-xs text-slate-600">
                    Iter / Ulang
                  </label>
                  <input
                    id="rx-refills"
                    type="number"
                    min={0}
                    max={12}
                    value={rxForm.refills}
                    onChange={(e) => setRxForm({ ...rxForm, refills: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <input
                type="text"
                aria-label="Instruksi penggunaan obat"
                value={rxForm.instructions}
                onChange={(e) => setRxForm({ ...rxForm, instructions: e.target.value })}
                placeholder="Instruksi untuk pasien / farmasi"
                className="flex-1 min-w-[220px] rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingRx}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingRx && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>Simpan Resep</span>
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                  <th className="px-4 py-3">Nama Obat</th>
                  <th className="px-4 py-3">Dosis & Sediaan</th>
                  <th className="px-4 py-3">Aturan Pakai</th>
                  <th className="px-4 py-3 text-right">Jumlah / Iter</th>
                  <th className="px-4 py-3">Instruksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(encounter.prescriptions?.length ?? 0) === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Belum ada resep obat pada kunjungan ini.
                    </td>
                  </tr>
                ) : (
                  encounter.prescriptions!.map((rx) => (
                    <tr key={rx.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{rx.drug_name}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {rx.dosage} · {rx.form || 'Oral'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{rx.frequency}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {rx.quantity} / {rx.refills}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{rx.instructions || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FEE SHEET / MEDICAL SERVICES TAB */}
      {tab === 'fees' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddService}
            className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Tambah Layanan ke Lembar Biaya
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-600">
                Perkiraan total baris:{' '}
                <strong className="text-slate-900">{formatCurrency(previewFeeTotal)}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label htmlFor="fee-svc" className="mb-1 block text-xs text-slate-600">
                  Layanan Medis
                </label>
                <select
                  id="fee-svc"
                  value={feeServiceId}
                  onChange={(e) => setFeeServiceId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  {activeServices.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {svc.code} — {svc.name} ({formatCurrency(svc.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="fee-qty" className="mb-1 block text-xs text-slate-600">
                  Jumlah
                </label>
                <input
                  id="fee-qty"
                  type="number"
                  min={1}
                  value={feeQty}
                  onChange={(e) => setFeeQty(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="fee-discount" className="mb-1 block text-xs text-slate-600">
                  Diskon (Rp)
                </label>
                <input
                  id="fee-discount"
                  type="number"
                  min={0}
                  step="1000"
                  value={feeDiscount}
                  onChange={(e) => setFeeDiscount(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                aria-label="Catatan klinis atau tagihan"
                value={feeNotes}
                onChange={(e) => setFeeNotes(e.target.value)}
                placeholder="Catatan klinis atau keterangan tagihan (opsional)"
                className="flex-1 min-w-[220px] rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingFee || !feeServiceId}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Layanan</span>
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                  <th className="px-4 py-3">Layanan</th>
                  <th className="px-4 py-3 text-right">Jml</th>
                  <th className="px-4 py-3 text-right">Harga Satuan</th>
                  <th className="px-4 py-3 text-right">Diskon</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status Bayar</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(encounter.encounter_services?.length ?? 0) === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Belum ada layanan medis yang ditagihkan pada kunjungan ini.
                    </td>
                  </tr>
                ) : (
                  encounter.encounter_services!.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {item.service?.name ?? `Layanan #${item.medical_service_id}`}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {item.service?.code ?? '—'}
                          {item.clinical_notes ? ` · ${item.clinical_notes}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrency(item.discount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(item.total_price)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            item.billing_status === 'paid'
                              ? 'font-medium text-emerald-700'
                              : 'font-medium text-amber-700'
                          }
                        >
                          {item.billing_status === 'paid' ? 'Lunas' : 'Belum Dibayar'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={item.billing_status === 'paid'}
                          onClick={() => handleRemoveService(item.id)}
                          aria-label={`Hapus ${item.service?.name ?? 'layanan'}`}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 bg-slate-50/70 px-5 py-4">
              <div>
                <button
                  type="button"
                  disabled={markingPaid || feeSummary.unpaid_count === 0}
                  onClick={handleMarkPaid}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-600"
                >
                  {markingPaid && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>
                    {feeSummary.unpaid_count > 0 ? 'Tandai Semua Lunas' : 'Semua Sudah Lunas'}
                  </span>
                </button>
              </div>
              <dl className="space-y-1 text-right font-mono text-xs tabular-nums">
                <div className="flex justify-end gap-8 text-slate-600">
                  <dt>Subtotal</dt>
                  <dd>{formatCurrency(feeSummary.subtotal)}</dd>
                </div>
                <div className="flex justify-end gap-8 text-slate-600">
                  <dt>Diskon</dt>
                  <dd>-{formatCurrency(feeSummary.total_discount)}</dd>
                </div>
                <div className="flex justify-end gap-8 border-t border-slate-200 pt-1.5 text-sm font-semibold text-slate-900">
                  <dt>Total Tagihan</dt>
                  <dd>{formatCurrency(feeSummary.grand_total)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
