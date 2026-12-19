import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Plus,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import {
  calculateAge,
  classifyBmi,
  formatShortDate,
  formatTime,
  getPatientInitials,
} from '../lib/clinicMath';
import type {
  ClinicAiReviewResult,
  Department,
  Gender,
  IssueSeverity,
  IssueType,
  PatientChart,
} from '../types/clinic';
import { GeminiPanel } from './GeminiPanel';
import { Modal } from './Modal';

interface PatientChartViewProps {
  patientId: number;
  departments: Department[];
  activeProviderId: number;
  onBack: () => void;
  onOpenEncounter: (encounterId: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  allergy: 'Alergi',
  medical_problem: 'Masalah Medis',
  medication: 'Obat Rutin',
  surgery: 'Riwayat Operasi',
};

const SEVERITY_LABELS: Record<IssueSeverity, string> = {
  mild: 'Ringan',
  moderate: 'Sedang',
  severe: 'Berat',
};

const GENDER_LABELS: Record<Gender, string> = {
  male: 'Laki-laki',
  female: 'Perempuan',
  other: 'Lainnya',
};

export function PatientChartView({
  patientId,
  departments,
  activeProviderId,
  onBack,
  onOpenEncounter,
  onNotify,
}: PatientChartViewProps) {
  const [chart, setChart] = useState<PatientChart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add issue modal
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueType, setIssueType] = useState<IssueType>('medical_problem');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueCode, setIssueCode] = useState('');
  const [issueSeverity, setIssueSeverity] = useState<IssueSeverity>('moderate');
  const [issueReaction, setIssueReaction] = useState('');
  const [issueComments, setIssueComments] = useState('');
  const [savingIssue, setSavingIssue] = useState(false);

  // New encounter modal
  const [encModalOpen, setEncModalOpen] = useState(false);
  const [encDeptId, setEncDeptId] = useState(String(departments[0]?.id ?? 1));
  const [encReason, setEncReason] = useState('');
  const [creatingEnc, setCreatingEnc] = useState(false);

  // Gemini chart summary
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<ClinicAiReviewResult | null>(null);

  const loadChart = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await clinicApi.getPatientChart(patientId);
      setChart(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat rekam medis pasien.');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadChart();
  }, [loadChart]);

  const handleToggleIssue = async (issueId: number, currentActive: boolean) => {
    try {
      await clinicApi.updateIssue(issueId, { is_active: !currentActive });
      await loadChart();
      onNotify(currentActive ? 'Masalah medis diselesaikan.' : 'Masalah medis diaktifkan kembali.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui riwayat medis.', 'error');
    }
  };

  const handleAddIssue = async (e: FormEvent) => {
    e.preventDefault();
    if (!issueTitle.trim()) return;
    setSavingIssue(true);
    try {
      await clinicApi.addPatientIssue(patientId, {
        type: issueType,
        title: issueTitle.trim(),
        diagnosis_code: issueCode.trim() || null,
        severity: issueSeverity,
        reaction: issueType === 'allergy' ? issueReaction.trim() || null : null,
        comments: issueComments.trim() || null,
      });
      await loadChart();
      onNotify('Riwayat medis pasien berhasil disimpan.', 'success');
      setIssueModalOpen(false);
      setIssueTitle('');
      setIssueCode('');
      setIssueReaction('');
      setIssueComments('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Tidak dapat menyimpan riwayat medis.', 'error');
    } finally {
      setSavingIssue(false);
    }
  };

  const handleCreateEncounter = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingEnc(true);
    try {
      const res = await clinicApi.createEncounter({
        patient_id: patientId,
        department_id: Number(encDeptId),
        provider_id: activeProviderId,
        reason: encReason.trim() || 'Konsultasi klinis rawat jalan',
      });
      onNotify(`Kunjungan ${res.data.encounter_number} dimulai.`, 'success');
      setEncModalOpen(false);
      setEncReason('');
      onOpenEncounter(res.data.id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Tidak dapat membuat kunjungan baru.', 'error');
    } finally {
      setCreatingEnc(false);
    }
  };

  const handleRunSummary = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await clinicApi.aiChartSummary(patientId);
      setAiResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Ringkasan rekam medis gagal dibuat.');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-28 w-full animate-pulse rounded-lg bg-white border border-slate-200" />
        <div className="h-64 w-full animate-pulse rounded-lg bg-white border border-slate-200" />
      </div>
    );
  }

  if (error || !chart) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {error ?? 'Rekam medis pasien tidak ditemukan.'}
      </div>
    );
  }

  const activeAllergies = chart.issues.filter((i) => i.type === 'allergy' && i.is_active);
  const latestVitals = chart.vital_signs[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Pasien</span>
        </button>

        <button
          type="button"
          onClick={() => setEncModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Kunjungan Baru</span>
        </button>
      </div>

      {/* Patient Demographic Header */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-slate-900 font-display text-sm font-semibold text-white">
              {getPatientInitials(chart.first_name, chart.last_name)}
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {chart.first_name} {chart.last_name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="font-mono font-medium text-slate-800">{chart.mrn}</span>
                <span aria-hidden="true">·</span>
                <span>{GENDER_LABELS[chart.gender]}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {calculateAge(chart.dob)} thn ({formatShortDate(chart.dob)})
                </span>
                {chart.blood_type && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-medium">Gol. Darah {chart.blood_type}</span>
                  </>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono tabular-nums">{chart.phone}</span>
                <span aria-hidden="true">·</span>
                <span>{chart.insurance_provider || 'Umum / Tunai'}</span>
                {chart.insurance_number && (
                  <span className="font-mono">({chart.insurance_number})</span>
                )}
              </div>
            </div>
          </div>

          {latestVitals && (
            <div className="text-right text-xs text-slate-500">
              <div className="font-medium text-slate-700">Tanda Vital Terakhir</div>
              <div className="mt-0.5 font-mono tabular-nums text-slate-900">
                {latestVitals.bps}/{latestVitals.bpd} mmHg · Nadi {latestVitals.pulse ?? '—'} · SpO2{' '}
                {latestVitals.oxygen_saturation ?? '—'}%
              </div>
              <div className="mt-0.5 font-mono tabular-nums">
                IMT {latestVitals.bmi ?? '—'} ({classifyBmi(latestVitals.bmi)})
              </div>
            </div>
          )}
        </div>

        {activeAllergies.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-red-800">
            <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" aria-hidden="true" />
            <span className="font-semibold">Peringatan alergi:</span>
            <span>
              {activeAllergies
                .map((a) => `${a.title}${a.severity ? ` (${SEVERITY_LABELS[a.severity]})` : ''}`)
                .join(' · ')}
            </span>
          </div>
        )}
      </section>

      {/* Gemini High-Thinking Longitudinal Chart Summary */}
      <GeminiPanel
        title="Ringkasan Rekam Medis Longitudinal"
        description="Menyusun ringkasan serah terima klinis mencakup peringatan alergi, penyakit kronis, tren tanda vital, dan fokus tindak lanjut."
        actionLabel="Ringkas Rekam Medis"
        loading={aiLoading}
        error={aiError}
        result={aiResult}
        onRun={() => void handleRunSummary()}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* OpenEMR Lists / Patient Issues */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Riwayat & Masalah Medis
              </h2>
              <p className="text-xs text-slate-500">Masalah medis, alergi, obat rutin, operasi</p>
            </div>
            <button
              type="button"
              onClick={() => setIssueModalOpen(true)}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap"
            >
              + Tambah Riwayat
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {chart.issues.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">
                Belum ada riwayat penyakit atau alergi yang tercatat.
              </p>
            ) : (
              chart.issues.map((issue) => (
                <div key={issue.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">
                        <span
                          className={
                            issue.type === 'allergy' && issue.is_active
                              ? 'font-medium text-red-700'
                              : ''
                          }
                        >
                          {ISSUE_TYPE_LABELS[issue.type]}
                        </span>
                        {issue.diagnosis_code && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono">{issue.diagnosis_code}</span>
                          </>
                        )}
                        {issue.severity && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{SEVERITY_LABELS[issue.severity]}</span>
                          </>
                        )}
                      </div>
                      <p
                        className={`mt-0.5 text-sm font-medium ${
                          issue.is_active ? 'text-slate-900' : 'text-slate-400 line-through'
                        }`}
                      >
                        {issue.title}
                      </p>
                      {(issue.reaction || issue.comments) && (
                        <p className="mt-1 text-xs text-slate-600">
                          {issue.reaction ? `Reaksi: ${issue.reaction}. ` : ''}
                          {issue.comments ?? ''}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleIssue(issue.id, issue.is_active)}
                      className="text-xs font-medium text-slate-500 hover:text-teal-700 whitespace-nowrap shrink-0"
                    >
                      {issue.is_active ? 'Selesaikan' : 'Aktifkan Lagi'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Encounters History */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Riwayat Kunjungan
            </h2>
            <p className="text-xs text-slate-500">Daftar kunjungan OpenEMR (form_encounter)</p>
          </div>
          <div className="divide-y divide-slate-100">
            {chart.encounters.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">
                Belum ada riwayat kunjungan. Mulai kunjungan baru di atas.
              </p>
            ) : (
              chart.encounters.map((enc) => (
                <div
                  key={enc.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">
                        {enc.encounter_number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatShortDate(enc.encounter_date)} {formatTime(enc.encounter_date)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          enc.status === 'open'
                            ? 'font-medium text-teal-700'
                            : 'text-slate-500'
                        }
                      >
                        {enc.status === 'open' ? 'Terbuka' : 'Selesai'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {enc.reason || 'Konsultasi rawat jalan'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {enc.department?.name ?? '—'} · {enc.provider?.name ?? '—'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenEncounter(enc.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-300 hover:text-teal-800 whitespace-nowrap shrink-0"
                  >
                    <span>Buka Kunjungan</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Unified Tree 3 Pelayanan Medis Summary (IGD, Rawat Inap & CPPT, Ruang Operasi) */}
      {(chart.igd_records?.length ||
        chart.inpatient_records?.length ||
        chart.surgery_records?.length) ? (
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Riwayat Pelayanan Medis Terintegrasi (IGD, Rawat Inap &amp; Ruang Operasi)
            </h2>
            <p className="text-xs text-slate-500">
              Sinkronisasi episode gawat darurat, admisi bangsal/CPPT, dan tindakan bedah pasien ini.
            </p>
          </div>
          <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            <div className="p-5 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Triase IGD ({chart.igd_records?.length ?? 0})
              </h3>
              {!chart.igd_records?.length ? (
                <p className="text-xs text-slate-400">Tidak ada riwayat IGD.</p>
              ) : (
                chart.igd_records.map((igd) => (
                  <div key={igd.id} className="border-t border-slate-100 pt-2 text-xs">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-red-700 uppercase">
                        {igd.kategori} ({igd.prioritas})
                      </span>
                      <span className="text-slate-500">{formatShortDate(igd.waktu_triase)}</span>
                    </div>
                    <p className="mt-0.5 text-slate-800">{igd.keluhan_utama}</p>
                    <p className="text-slate-500">Disposisi: {igd.status_lanjut}</p>
                  </div>
                ))
              )}
            </div>

            <div className="p-5 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Rawat Inap &amp; CPPT ({chart.inpatient_records?.length ?? 0})
              </h3>
              {!chart.inpatient_records?.length ? (
                <p className="text-xs text-slate-400">Tidak ada riwayat rawat inap.</p>
              ) : (
                chart.inpatient_records.map((ranap) => (
                  <div key={ranap.id} className="border-t border-slate-100 pt-2 text-xs">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-teal-800">{ranap.bed_nama}</span>
                      <span className="text-slate-500">{ranap.status_rawat_inap}</span>
                    </div>
                    <p className="mt-0.5 text-slate-800">{ranap.diagnosis_masuk}</p>
                    <p className="text-slate-500">
                      Masuk {formatShortDate(ranap.tanggal_masuk)}
                      {ranap.tanggal_keluar ? ` · Pulang ${formatShortDate(ranap.tanggal_keluar)}` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="p-5 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Ruang Operasi ({chart.surgery_records?.length ?? 0})
              </h3>
              {!chart.surgery_records?.length ? (
                <p className="text-xs text-slate-400">Tidak ada riwayat tindakan operasi.</p>
              ) : (
                chart.surgery_records.map((op) => (
                  <div key={op.id} className="border-t border-slate-100 pt-2 text-xs">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-slate-900">{op.ruang}</span>
                      <span className="text-slate-500">{op.status_operasi}</span>
                    </div>
                    <p className="mt-0.5 font-medium text-slate-800">{op.jenis_operasi}</p>
                    <p className="text-slate-500">
                      {formatShortDate(op.waktu_mulai)} · {op.dokter_bedah_nama}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* Add Issue Modal */}
      <Modal
        open={issueModalOpen}
        title="Tambah Riwayat Medis Pasien"
        subtitle="Catat alergi, masalah medis, obat rutin, atau riwayat operasi (tabel lists OpenEMR)."
        onClose={() => setIssueModalOpen(false)}
      >
        <form onSubmit={handleAddIssue} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-type" className="mb-1 block text-xs font-medium text-slate-700">
                Jenis
              </label>
              <select
                id="issue-type"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as IssueType)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="medical_problem">Masalah Medis</option>
                <option value="allergy">Alergi</option>
                <option value="medication">Obat Rutin</option>
                <option value="surgery">Riwayat Operasi</option>
              </select>
            </div>
            <div>
              <label htmlFor="issue-severity" className="mb-1 block text-xs font-medium text-slate-700">
                Derajat Keparahan
              </label>
              <select
                id="issue-severity"
                value={issueSeverity}
                onChange={(e) => setIssueSeverity(e.target.value as IssueSeverity)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="mild">Ringan</option>
                <option value="moderate">Sedang</option>
                <option value="severe">Berat</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="issue-title" className="mb-1 block text-xs font-medium text-slate-700">
                Nama Kondisi / Alergi *
              </label>
              <input
                id="issue-title"
                required
                value={issueTitle}
                onChange={(e) => setIssueTitle(e.target.value)}
                placeholder="mis. Alergi Penisilin atau Diabetes Melitus Tipe 2"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="issue-code" className="mb-1 block text-xs font-medium text-slate-700">
                Kode ICD-10
              </label>
              <input
                id="issue-code"
                value={issueCode}
                onChange={(e) => setIssueCode(e.target.value)}
                placeholder="Z88.0"
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          </div>
          {issueType === 'allergy' && (
            <div>
              <label htmlFor="issue-reaction" className="mb-1 block text-xs font-medium text-slate-700">
                Reaksi Alergi
              </label>
              <input
                id="issue-reaction"
                value={issueReaction}
                onChange={(e) => setIssueReaction(e.target.value)}
                placeholder="mis. Biduran, pembengkakan wajah"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          )}
          <div>
            <label htmlFor="issue-comments" className="mb-1 block text-xs font-medium text-slate-700">
              Catatan Klinis
            </label>
            <textarea
              id="issue-comments"
              rows={2}
              value={issueComments}
              onChange={(e) => setIssueComments(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setIssueModalOpen(false)}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingIssue}
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {savingIssue && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Simpan Riwayat</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* New Encounter Modal */}
      <Modal
        open={encModalOpen}
        title="Mulai Kunjungan Baru"
        subtitle={`Buat catatan kunjungan OpenEMR untuk ${chart.first_name} ${chart.last_name}.`}
        onClose={() => setEncModalOpen(false)}
      >
        <form onSubmit={handleCreateEncounter} className="space-y-4">
          <div>
            <label htmlFor="enc-dept" className="mb-1 block text-xs font-medium text-slate-700">
              Poli / Departemen
            </label>
            <select
              id="enc-dept"
              value={encDeptId}
              onChange={(e) => setEncDeptId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="enc-reason" className="mb-1 block text-xs font-medium text-slate-700">
              Keluhan Utama
            </label>
            <textarea
              id="enc-reason"
              rows={3}
              required
              value={encReason}
              onChange={(e) => setEncReason(e.target.value)}
              placeholder="Alasan kunjungan dan awal mula gejala..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setEncModalOpen(false)}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creatingEnc}
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {creatingEnc && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Buka Kunjungan</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
