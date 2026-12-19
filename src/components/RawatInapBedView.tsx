import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRightLeft,
  BedDouble,
  ClipboardPlus,
  Loader2,
  LogOut,
  Plus,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatShortDate, formatTime } from '../lib/clinicMath';
import type { BedInfo, BedStatus, InpatientAdmission, Patient } from '../types/clinic';
import { Modal } from './Modal';

interface RawatInapBedViewProps {
  patients: Patient[];
  onOpenPatientChart: (patientId: number) => void;
  onOpenEncounter: (encounterId: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const BED_STATUS_STYLE: Record<BedStatus, { text: string; card: string }> = {
  Kosong: { text: 'text-emerald-700 font-semibold', card: 'border-emerald-200 bg-white' },
  Terisi: { text: 'text-teal-800 font-semibold', card: 'border-teal-300 bg-teal-50/40' },
  Dibersihkan: { text: 'text-amber-700 font-semibold', card: 'border-amber-200 bg-amber-50/30' },
  Pemeliharaan: { text: 'text-slate-600 font-semibold', card: 'border-slate-300 bg-slate-50' },
};

export function RawatInapBedView({
  patients,
  onOpenPatientChart,
  onOpenEncounter,
  onNotify,
}: RawatInapBedViewProps) {
  const [beds, setBeds] = useState<BedInfo[]>([]);
  const [bor, setBor] = useState(0);
  const [alos, setAlos] = useState(0);
  const [admissions, setAdmissions] = useState<InpatientAdmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Admisi modal
  const [admitModalOpen, setAdmitModalOpen] = useState(false);
  const [admitBedId, setAdmitBedId] = useState<number | ''>('');
  const [admitPatientId, setAdmitPatientId] = useState<string>(patients[0] ? String(patients[0].id) : '');
  const [admitDiagnosis, setAdmitDiagnosis] = useState('');
  const [admitting, setAdmitting] = useState(false);

  // CPPT modal
  const [cpptTarget, setCpptTarget] = useState<InpatientAdmission | null>(null);
  const [cpptS, setCpptS] = useState('');
  const [cpptO, setCpptO] = useState('');
  const [cpptA, setCpptA] = useState('');
  const [cpptP, setCpptP] = useState('');
  const [cpptI, setCpptI] = useState('');
  const [savingCppt, setSavingCppt] = useState(false);

  // Discharge confirmation modal
  const [dischargeTarget, setDischargeTarget] = useState<InpatientAdmission | null>(null);
  const [dischargeConfirmed, setDischargeConfirmed] = useState(false);
  const [discharging, setDischarging] = useState(false);

  // Mutasi modal
  const [mutasiTarget, setMutasiTarget] = useState<InpatientAdmission | null>(null);
  const [mutasiBedId, setMutasiBedId] = useState<string>('');
  const [mutating, setMutating] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bedRes, ranapRes] = await Promise.all([
        clinicApi.listKamarBed(),
        clinicApi.listInpatientAdmissions(false),
      ]);
      setBeds(bedRes.data.bed);
      setBor(bedRes.data.bor);
      setAlos(bedRes.data.alos);
      setAdmissions(ranapRes.data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat data rawat inap & bed.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const emptyBeds = beds.filter((b) => b.status === 'Kosong');

  const handleBedStatusChange = async (idLocation: number, nextStatus: BedStatus) => {
    setBusyId(idLocation);
    try {
      const res = await clinicApi.updateBedStatus(idLocation, nextStatus);
      onNotify(res.message, 'success');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengubah status bed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!admitBedId || !admitPatientId || !admitDiagnosis.trim()) return;
    setAdmitting(true);
    try {
      const res = await clinicApi.admitInpatient({
        id_location: Number(admitBedId),
        id_pasien: Number(admitPatientId),
        diagnosis_masuk: admitDiagnosis.trim(),
      });
      onNotify(res.message, 'success');
      setAdmitModalOpen(false);
      setAdmitDiagnosis('');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Admisi rawat inap gagal.', 'error');
    } finally {
      setAdmitting(false);
    }
  };

  const handleRencanaPulang = async (adm: InpatientAdmission) => {
    setBusyId(adm.id);
    try {
      const res = await clinicApi.planInpatientDischarge(adm.id);
      onNotify(res.message, 'success');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menetapkan rencana pulang.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDischarge = async (e: FormEvent) => {
    e.preventDefault();
    if (!dischargeTarget) return;
    setDischarging(true);
    try {
      const res = await clinicApi.dischargeInpatient(dischargeTarget.id, dischargeConfirmed);
      onNotify(res.message, 'success');
      setDischargeTarget(null);
      setDischargeConfirmed(false);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memulangkan pasien.', 'error');
    } finally {
      setDischarging(false);
    }
  };

  const handleMutasi = async (e: FormEvent) => {
    e.preventDefault();
    if (!mutasiTarget || !mutasiBedId) return;
    setMutating(true);
    try {
      const res = await clinicApi.transferInpatientBed(mutasiTarget.id, Number(mutasiBedId));
      onNotify(res.message, 'success');
      setMutasiTarget(null);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Mutasi bed gagal.', 'error');
    } finally {
      setMutating(false);
    }
  };

  const handleAddCppt = async (e: FormEvent) => {
    e.preventDefault();
    if (!cpptTarget) return;
    setSavingCppt(true);
    try {
      const res = await clinicApi.addCpptEntry(cpptTarget.id, {
        subjektif: cpptS.trim(),
        objektif: cpptO.trim(),
        asesmen: cpptA.trim(),
        perencanaan: cpptP.trim(),
        instruksi: cpptI.trim() || null,
      });
      onNotify(res.message, 'success');
      setCpptS('');
      setCpptO('');
      setCpptA('');
      setCpptP('');
      setCpptI('');
      await loadAll();
      // Refresh cpptTarget reference
      const fresh = await clinicApi.listInpatientAdmissions(false);
      const updated = fresh.data.find((r) => r.id === cpptTarget.id) ?? null;
      setCpptTarget(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan CPPT.', 'error');
    } finally {
      setSavingCppt(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Pelayanan Medis · Okupansi Tempat Tidur (ST-1) &amp; Catatan Perkembangan Pasien (CPPT)
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Rawat Inap &amp; Kamar Bed
          </h1>
        </div>
        <button
          type="button"
          disabled={emptyBeds.length === 0}
          onClick={() => {
            setAdmitBedId(emptyBeds[0]?.id_location ?? '');
            if (!admitPatientId && patients[0]) setAdmitPatientId(String(patients[0].id));
            setAdmitModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Admisi Rawat Inap</span>
        </button>
      </div>

      {/* BOR / ALOS & Status Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">BOR (Bed Occupancy Rate)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-teal-700">{bor}%</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">ALOS (Rata-rata Lama Rawat)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {alos} hari
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Bed Kosong / Siap</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {emptyBeds.length} / {beds.length}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Dibersihkan / Pemeliharaan</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {beds.filter((b) => b.status === 'Dibersihkan' || b.status === 'Pemeliharaan').length}
          </p>
        </div>
      </div>

      {/* 4-State Bed Map */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Peta Ketersediaan Kamar &amp; Bed (ST-1)</h2>
            <p className="text-xs text-slate-500">
              Terisi hanya melalui admisi; pasien pulang otomatis mengubah bed ke Dibersihkan sebelum siap dipakai ulang.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">Memuat peta bed...</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {beds.map((bed) => {
              const st = BED_STATUS_STYLE[bed.status];
              return (
                <div key={bed.id_location} className={`rounded-md border p-4 space-y-2.5 ${st.card}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-mono text-sm font-bold text-slate-900">
                      <BedDouble className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      <span>{bed.nama}</span>
                    </div>
                    <span className={`text-xs ${st.text}`}>{bed.status}</span>
                  </div>

                  {bed.pasien ? (
                    <div className="text-xs space-y-1">
                      <button
                        type="button"
                        onClick={() => onOpenPatientChart(bed.pasien!.id_pasien)}
                        className="font-semibold text-slate-900 hover:text-teal-700 hover:underline text-left"
                      >
                        {bed.pasien.nama}
                      </button>
                      <div className="font-mono text-[11px] text-slate-500">
                        {bed.pasien.rm} · {bed.pasien.status_rawat_inap}
                      </div>
                      <div className="line-clamp-2 text-slate-600">{bed.pasien.diagnosis_masuk}</div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">
                      {bed.status === 'Kosong'
                        ? 'Siap menerima admisi pasien baru.'
                        : bed.status === 'Dibersihkan'
                          ? 'Menunggu sanitasi petugas sebelum dibuka.'
                          : 'Sedang dalam perbaikan fasilitas.'}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {bed.status === 'Kosong' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setAdmitBedId(bed.id_location);
                            setAdmitModalOpen(true);
                          }}
                          className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-teal-800"
                        >
                          Admisi
                        </button>
                        <button
                          type="button"
                          disabled={busyId === bed.id_location}
                          onClick={() => void handleBedStatusChange(bed.id_location, 'Pemeliharaan')}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Wrench className="h-3 w-3" aria-hidden="true" />
                          <span>Pemeliharaan</span>
                        </button>
                      </>
                    )}
                    {(bed.status === 'Dibersihkan' || bed.status === 'Pemeliharaan') && (
                      <button
                        type="button"
                        disabled={busyId === bed.id_location}
                        onClick={() => void handleBedStatusChange(bed.id_location, 'Kosong')}
                        className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>Tandai Siap (Kosong)</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active & Recent Inpatient Admissions + CPPT */}
      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Daftar Perawatan &amp; CPPT (SOAP)</h2>
        </div>
        <table className="w-full min-w-[880px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="px-4 py-3">Bed &amp; Masuk</th>
              <th className="px-4 py-3">Pasien</th>
              <th className="px-4 py-3">Diagnosis Masuk</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi Rawat Inap</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {admissions.map((adm) => (
              <tr key={adm.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 align-top whitespace-nowrap">
                  <div className="font-mono font-semibold text-slate-900">{adm.bed_nama}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    Masuk {formatShortDate(adm.tanggal_masuk)} {formatTime(adm.tanggal_masuk)}
                  </div>
                  {adm.tanggal_keluar && (
                    <div className="font-mono text-[11px] text-emerald-700">
                      Pulang {formatShortDate(adm.tanggal_keluar)}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 align-top whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onOpenPatientChart(adm.patient_id)}
                    className="font-medium text-slate-900 hover:text-teal-700 hover:underline text-left"
                  >
                    {adm.patient
                      ? `${adm.patient.first_name} ${adm.patient.last_name}`
                      : `Pasien #${adm.patient_id}`}
                  </button>
                  <div className="font-mono text-xs text-slate-500">{adm.patient?.mrn ?? '—'}</div>
                </td>
                <td className="max-w-xs px-4 py-3 align-top text-xs text-slate-700">
                  <div>{adm.diagnosis_masuk}</div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {adm.cppt?.length ?? 0} catatan CPPT
                  </div>
                </td>
                <td className="px-4 py-3 align-top whitespace-nowrap text-xs">
                  <span
                    className={
                      adm.status_rawat_inap === 'Selesai / Pulang'
                        ? 'text-emerald-700'
                        : adm.status_rawat_inap === 'Rencana Pulang'
                          ? 'text-amber-700 font-semibold'
                          : 'text-teal-700 font-semibold'
                    }
                  >
                    {adm.status_rawat_inap}
                  </span>
                </td>
                <td className="px-4 py-3 align-top text-right">
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCpptTarget(adm)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <ClipboardPlus className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                      <span>CPPT ({adm.cppt?.length ?? 0})</span>
                    </button>

                    {!adm.tanggal_keluar && (
                      <>
                        {adm.status_rawat_inap === 'Dirawat' && (
                          <button
                            type="button"
                            disabled={busyId === adm.id}
                            onClick={() => void handleRencanaPulang(adm)}
                            className="rounded border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                          >
                            Rencana Pulang
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={emptyBeds.length === 0}
                          onClick={() => {
                            setMutasiTarget(adm);
                            setMutasiBedId(emptyBeds[0] ? String(emptyBeds[0].id_location) : '');
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Mutasi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDischargeTarget(adm);
                            setDischargeConfirmed(false);
                          }}
                          className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                        >
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Pulangkan</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenEncounter(adm.encounter_id)}
                      className="text-xs font-medium text-teal-700 hover:underline px-1.5"
                    >
                      Chart
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Admisi Modal */}
      <Modal
        open={admitModalOpen}
        title="Admisi Pasien Rawat Inap"
        subtitle="Menempatkan pasien ke bed Kosong (otomatis mengubah status bed ke Terisi dan membuka Encounter Rawat Inap)."
        onClose={() => setAdmitModalOpen(false)}
      >
        <form onSubmit={handleAdmit} className="space-y-4">
          <div>
            <label htmlFor="admit-bed" className="mb-1 block text-xs font-medium text-slate-700">
              Pilih Bed Tersedia (Kosong) *
            </label>
            <select
              id="admit-bed"
              required
              value={admitBedId}
              onChange={(e) => setAdmitBedId(Number(e.target.value))}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {emptyBeds.map((b) => (
                <option key={b.id_location} value={b.id_location}>
                  {b.nama}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="admit-patient" className="mb-1 block text-xs font-medium text-slate-700">
              Pasien *
            </label>
            <select
              id="admit-patient"
              required
              value={admitPatientId}
              onChange={(e) => setAdmitPatientId(e.target.value)}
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
            <label htmlFor="admit-diag" className="mb-1 block text-xs font-medium text-slate-700">
              Diagnosis Masuk *
            </label>
            <textarea
              id="admit-diag"
              required
              rows={2}
              value={admitDiagnosis}
              onChange={(e) => setAdmitDiagnosis(e.target.value)}
              placeholder="mis. Observasi Demam Tifoid / Pneumonia Komunitas"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setAdmitModalOpen(false)}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={admitting}
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {admitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Proses Admisi</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* CPPT Modal (Append-only SOAP) */}
      <Modal
        open={Boolean(cpptTarget)}
        title="CPPT — Catatan Perkembangan Pasien Terintegrasi"
        subtitle={
          cpptTarget
            ? `${cpptTarget.patient?.first_name ?? ''} ${cpptTarget.patient?.last_name ?? ''} · ${cpptTarget.bed_nama} · Append-only (disinkronkan ke SOAP OpenEMR)`
            : ''
        }
        onClose={() => setCpptTarget(null)}
      >
        {cpptTarget && (
          <div className="space-y-4">
            {!cpptTarget.tanggal_keluar && (
              <form onSubmit={handleAddCppt} className="space-y-3 border-b border-slate-200 pb-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cppt-s" className="mb-1 block text-xs font-medium text-slate-700">
                      Subjektif (S) *
                    </label>
                    <textarea
                      id="cppt-s"
                      required
                      rows={2}
                      value={cpptS}
                      onChange={(e) => setCpptS(e.target.value)}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="cppt-o" className="mb-1 block text-xs font-medium text-slate-700">
                      Objektif (O) *
                    </label>
                    <textarea
                      id="cppt-o"
                      required
                      rows={2}
                      value={cpptO}
                      onChange={(e) => setCpptO(e.target.value)}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="cppt-a" className="mb-1 block text-xs font-medium text-slate-700">
                      Asesmen (A) *
                    </label>
                    <textarea
                      id="cppt-a"
                      required
                      rows={2}
                      value={cpptA}
                      onChange={(e) => setCpptA(e.target.value)}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="cppt-p" className="mb-1 block text-xs font-medium text-slate-700">
                      Perencanaan (P) *
                    </label>
                    <textarea
                      id="cppt-p"
                      required
                      rows={2}
                      value={cpptP}
                      onChange={(e) => setCpptP(e.target.value)}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="cppt-i" className="mb-1 block text-xs font-medium text-slate-700">
                    Instruksi Perawat / Terapi Tambahan
                  </label>
                  <input
                    id="cppt-i"
                    value={cpptI}
                    onChange={(e) => setCpptI(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingCppt}
                    className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {savingCppt && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    <span>Tambah Entri CPPT</span>
                  </button>
                </div>
              </form>
            )}

            <div className="max-h-64 space-y-3 overflow-y-auto">
              {(cpptTarget.cppt ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada catatan CPPT.</p>
              ) : (
                cpptTarget.cppt!.map((entry) => (
                  <div key={entry.id} className="rounded-md border border-slate-200 bg-slate-50/50 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-medium text-slate-900">
                      <span>{entry.penulis}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatShortDate(entry.waktu_catat)} {formatTime(entry.waktu_catat)}
                      </span>
                    </div>
                    <div>
                      <strong className="text-slate-600">S:</strong> {entry.subjektif}
                    </div>
                    <div>
                      <strong className="text-slate-600">O:</strong> {entry.objektif}
                    </div>
                    <div>
                      <strong className="text-slate-600">A:</strong> {entry.asesmen}
                    </div>
                    <div>
                      <strong className="text-slate-600">P:</strong> {entry.perencanaan}
                    </div>
                    {entry.instruksi && (
                      <div className="text-teal-800">
                        <strong>Instruksi:</strong> {entry.instruksi}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Discharge Modal */}
      <Modal
        open={Boolean(dischargeTarget)}
        title="Konfirmasi Pemulangan Pasien (Discharge)"
        subtitle="Bed akan berubah menjadi Dibersihkan dan tagihan rawat inap diteruskan ke Encounter."
        onClose={() => setDischargeTarget(null)}
      >
        {dischargeTarget && (
          <form onSubmit={handleDischarge} className="space-y-4">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              Pasien:{' '}
              <strong>
                {dischargeTarget.patient?.first_name} {dischargeTarget.patient?.last_name}
              </strong>{' '}
              ({dischargeTarget.bed_nama})
            </div>
            <label className="flex items-start gap-2.5 text-xs text-slate-800">
              <input
                type="checkbox"
                checked={dischargeConfirmed}
                onChange={(e) => setDischargeConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              <span>
                Saya memastikan resume pulang, obat pulang, dan administrasi rawat inap telah selesai.
              </span>
            </label>
            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setDischargeTarget(null)}
                className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={discharging || !dischargeConfirmed}
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {discharging && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Pulangkan Pasien</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Mutasi Bed Modal */}
      <Modal
        open={Boolean(mutasiTarget)}
        title="Mutasi Kamar / Bed Rawat Inap"
        subtitle="Memindahkan pasien ke bed lain yang berstatus Kosong (bed lama berubah ke Dibersihkan)."
        onClose={() => setMutasiTarget(null)}
      >
        {mutasiTarget && (
          <form onSubmit={handleMutasi} className="space-y-4">
            <div className="text-xs text-slate-700">
              Dari bed <strong className="font-mono">{mutasiTarget.bed_nama}</strong> untuk{' '}
              <strong>
                {mutasiTarget.patient?.first_name} {mutasiTarget.patient?.last_name}
              </strong>
            </div>
            <div>
              <label htmlFor="mutasi-bed" className="mb-1 block text-xs font-medium text-slate-700">
                Bed Tujuan (Kosong) *
              </label>
              <select
                id="mutasi-bed"
                required
                value={mutasiBedId}
                onChange={(e) => setMutasiBedId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {emptyBeds.map((b) => (
                  <option key={b.id_location} value={b.id_location}>
                    {b.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setMutasiTarget(null)}
                className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={mutating}
                className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {mutating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Pindahkan Kamar</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
