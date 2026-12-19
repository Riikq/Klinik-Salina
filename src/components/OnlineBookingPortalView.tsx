import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatShortDate, formatTime } from '../lib/clinicMath';
import type { QueueEntry, QueueStatus } from '../types/clinic';

interface OnlineBookingPortalViewProps {
  onBookingCreated: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const QUEUE_STATUS_TEXT: Record<QueueStatus, { label: string; cls: string }> = {
  waiting: { label: 'Menunggu Dipanggil', cls: 'text-slate-700' },
  called: { label: 'Sedang Dipanggil', cls: 'text-amber-700 font-semibold' },
  in_consultation: { label: 'Sedang Diperiksa', cls: 'text-teal-700 font-semibold' },
  completed: { label: 'Selesai', cls: 'text-emerald-700' },
  cancelled: { label: 'Dibatalkan', cls: 'text-slate-400 line-through' },
  no_show: { label: 'Tidak Hadir', cls: 'text-red-700' },
};

export function OnlineBookingPortalView({
  onBookingCreated,
  onNotify,
}: OnlineBookingPortalViewProps) {
  const [tab, setTab] = useState<'booking' | 'portal'>('booking');

  // --- Booking 4-step state ---
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [layananList, setLayananList] = useState<
    Array<{
      id: number;
      nama: string;
      kode_antrian: string;
      deskripsi: string;
      jam_hari_ini: { mulai: string; selesai: string } | null;
    }>
  >([]);
  const [selectedLayananId, setSelectedLayananId] = useState<number | null>(null);

  const [tanggalList, setTanggalList] = useState<
    Array<{ tanggal: string; hari: string; label: string; tersedia: boolean }>
  >([]);
  const [selectedTanggal, setSelectedTanggal] = useState<string>('');

  const [dokterList, setDokterList] = useState<
    Array<{
      id_jadwal: number;
      dokter: { id: number; nama: string; spesialisasi: string };
      lokasi: string;
      tanggal: string;
      jam_praktik: { mulai: string; selesai: string };
      jumlah_slot_tersedia: number;
      tersedia: boolean;
    }>
  >([]);
  const [selectedJadwalId, setSelectedJadwalId] = useState<number | null>(null);

  const [slotList, setSlotList] = useState<
    Array<{
      id_slot: number;
      mulai: string;
      selesai: string;
      sisa_kuota: number;
      bisa_dipilih: boolean;
      keterangan: string;
    }>
  >([]);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);

  const [jenisPasien, setJenisPasien] = useState<'pasien_lama' | 'pasien_baru'>('pasien_lama');
  const [lamaRm, setLamaRm] = useState('');
  const [lamaDob, setLamaDob] = useState('');
  const [verifiedProfile, setVerifiedProfile] = useState<{
    id_pasien: number;
    nomor_rekam_medis: string;
    nama_lengkap: string;
    jenis_kelamin: string;
    tanggal_lahir: string;
    nik_samar: string | null;
    bpjs_samar: string | null;
    punya_bpjs: boolean;
    nomor_telepon_samar: string | null;
    alamat: string | null;
  } | null>(null);
  const [verifyingPatient, setVerifyingPatient] = useState(false);

  const [baruNama, setBaruNama] = useState('');
  const [baruDob, setBaruDob] = useState('');
  const [baruJk, setBaruJk] = useState<'laki-laki' | 'perempuan'>('laki-laki');
  const [baruTelepon, setBaruTelepon] = useState('');
  const [baruAlamat, setBaruAlamat] = useState('');
  const [baruNik, setBaruNik] = useState('');
  const [baruBpjs, setBaruBpjs] = useState('');

  const [keluhan, setKeluhan] = useState('');
  const [persetujuan, setPersetujuan] = useState(false);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<QueueEntry | null>(null);
  const [loadingBookingStep, setLoadingBookingStep] = useState(false);

  // --- Portal Pasien state ---
  const [portalIdentitas, setPortalIdentitas] = useState('');
  const [portalDob, setPortalDob] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalSession, setPortalSession] = useState<{
    pasien: {
      id_pasien: number;
      nomor_rekam_medis: string;
      nama_lengkap: string;
      jenis_kelamin: string;
      tanggal_lahir: string;
      nik_samar: string | null;
      bpjs_samar: string | null;
      punya_bpjs: boolean;
      nomor_telepon_samar: string | null;
      alamat: string | null;
    };
    aktif: QueueEntry | null;
    posisi: {
      urutan: string[];
      sedang_dipanggil: string[];
      sedang_diperiksa: string[];
      sebelum_anda: number;
    } | null;
    kunjungan: QueueEntry[];
    ringkasan: { total: number; selesai: number; dibatalkan: number };
  } | null>(null);
  const [changeRequestMsg, setChangeRequestMsg] = useState('');
  const [sendingChangeReq, setSendingChangeReq] = useState(false);

  useEffect(() => {
    setLoadingBookingStep(true);
    clinicApi
      .getOnlineLayanan()
      .then((res) => setLayananList(res.data))
      .catch((err) => onNotify(err instanceof Error ? err.message : 'Gagal memuat layanan.', 'error'))
      .finally(() => setLoadingBookingStep(false));
  }, [onNotify]);

  const handleSelectLayanan = async (layananId: number) => {
    setSelectedLayananId(layananId);
    setSelectedTanggal('');
    setSelectedJadwalId(null);
    setSelectedSlotId(null);
    setDokterList([]);
    setSlotList([]);
    setLoadingBookingStep(true);
    try {
      const res = await clinicApi.getOnlineTanggal(layananId, 7);
      setTanggalList(res.data);
      const firstAvail = res.data.find((t) => t.tersedia) ?? res.data[0];
      if (firstAvail) {
        setSelectedTanggal(firstAvail.tanggal);
        const docRes = await clinicApi.getOnlineDokter(layananId, firstAvail.tanggal);
        setDokterList(docRes.data);
        const firstSched = docRes.data.find((d) => d.tersedia) ?? docRes.data[0];
        if (firstSched) {
          setSelectedJadwalId(firstSched.id_jadwal);
          const slotRes = await clinicApi.getJadwalSlots(firstSched.id_jadwal);
          setSlotList(slotRes.data);
        }
      }
      setStep(2);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat tanggal layanan.', 'error');
    } finally {
      setLoadingBookingStep(false);
    }
  };

  const handleSelectTanggal = async (tanggal: string) => {
    if (!selectedLayananId) return;
    setSelectedTanggal(tanggal);
    setSelectedJadwalId(null);
    setSelectedSlotId(null);
    setSlotList([]);
    setLoadingBookingStep(true);
    try {
      const docRes = await clinicApi.getOnlineDokter(selectedLayananId, tanggal);
      setDokterList(docRes.data);
      const firstSched = docRes.data.find((d) => d.tersedia) ?? docRes.data[0];
      if (firstSched) {
        setSelectedJadwalId(firstSched.id_jadwal);
        const slotRes = await clinicApi.getJadwalSlots(firstSched.id_jadwal);
        setSlotList(slotRes.data);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat jadwal dokter.', 'error');
    } finally {
      setLoadingBookingStep(false);
    }
  };

  const handleSelectJadwal = async (jadwalId: number) => {
    setSelectedJadwalId(jadwalId);
    setSelectedSlotId(null);
    setLoadingBookingStep(true);
    try {
      const slotRes = await clinicApi.getJadwalSlots(jadwalId);
      setSlotList(slotRes.data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat slot kunjungan.', 'error');
    } finally {
      setLoadingBookingStep(false);
    }
  };

  const handleVerifyExistingPatient = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!lamaRm.trim() || !lamaDob.trim()) {
      onNotify('Nomor RM dan tanggal lahir wajib diisi.', 'error');
      return;
    }
    setVerifyingPatient(true);
    try {
      const res = await clinicApi.verifyExistingPatient(lamaRm.trim(), lamaDob.trim());
      setVerifiedProfile(res.data);
      onNotify(`Data pasien ${res.data.nama_lengkap} terverifikasi.`, 'success');
    } catch (err) {
      setVerifiedProfile(null);
      onNotify(err instanceof Error ? err.message : 'Verifikasi pasien gagal.', 'error');
    } finally {
      setVerifyingPatient(false);
    }
  };

  const handleSubmitRegistration = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSlotId) {
      onNotify('Pilih slot jam kunjungan terlebih dahulu.', 'error');
      return;
    }
    if (jenisPasien === 'pasien_lama' && !verifiedProfile) {
      onNotify('Verifikasi data pasien lama terlebih dahulu sebelum mengirim.', 'error');
      return;
    }
    if (!persetujuan) {
      onNotify('Centang pernyataan persetujuan kebenaran data.', 'error');
      return;
    }
    setSubmittingBooking(true);
    try {
      const res = await clinicApi.submitOnlineRegistration({
        id_slot: selectedSlotId,
        jenis_pendaftaran: jenisPasien,
        persetujuan,
        keluhan: keluhan.trim() || undefined,
        pasien:
          jenisPasien === 'pasien_lama'
            ? {
                nomor_rekam_medis: lamaRm.trim(),
                tanggal_lahir: lamaDob.trim(),
              }
            : {
                nama_lengkap: baruNama.trim(),
                tanggal_lahir: baruDob,
                jenis_kelamin: baruJk,
                nomor_telepon: baruTelepon.trim(),
                alamat: baruAlamat.trim(),
                nik: baruNik.trim() || null,
                nomor_bpjs: baruBpjs.trim() || null,
              },
      });
      setCreatedTicket(res.data);
      onNotify(res.message, 'success');
      await onBookingCreated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Pendaftaran gagal.', 'error');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleCancelCreatedTicket = async () => {
    if (!createdTicket) return;
    try {
      const res = await clinicApi.cancelQueueTicket(createdTicket.id, 'Dibatalkan oleh pasien');
      setCreatedTicket(res.data);
      onNotify(res.message, 'success');
      await onBookingCreated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membatalkan pendaftaran.', 'error');
    }
  };

  const resetWizard = () => {
    setCreatedTicket(null);
    setStep(1);
    setSelectedSlotId(null);
    setVerifiedProfile(null);
    setKeluhan('');
    setPersetujuan(false);
  };

  const runPortalLogin = useCallback(
    async (identitas: string, dob: string) => {
      setPortalLoading(true);
      try {
        const res = await clinicApi.portalLogin(identitas.trim(), dob.trim());
        setPortalSession(res.data);
        onNotify(`Selamat datang, ${res.data.pasien.nama_lengkap}.`, 'success');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Gagal masuk ke portal pasien.', 'error');
      } finally {
        setPortalLoading(false);
      }
    },
    [onNotify],
  );

  const handlePortalSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runPortalLogin(portalIdentitas, portalDob);
  };

  const handleSendChangeRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!portalSession || changeRequestMsg.trim().length < 5) {
      onNotify('Tuliskan keterangan perubahan minimal 5 karakter.', 'error');
      return;
    }
    setSendingChangeReq(true);
    try {
      const res = await clinicApi.submitDataChangeTask(
        portalSession.pasien.id_pasien,
        changeRequestMsg.trim(),
      );
      setChangeRequestMsg('');
      onNotify(res.message, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Pengajuan gagal dikirim.', 'error');
    } finally {
      setSendingChangeReq(false);
    }
  };

  const selectedLayanan = layananList.find((l) => l.id === selectedLayananId);
  const selectedDokter = dokterList.find((d) => d.id_jadwal === selectedJadwalId);
  const selectedSlot = slotList.find((s) => s.id_slot === selectedSlotId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Klinik Salina · Modul Pendaftaran Online &amp; Portal Pasien
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Pendaftaran &amp; Portal Pasien
          </h1>
        </div>
        <div
          className="flex items-center gap-1 rounded-md border border-slate-200 bg-white p-1"
          role="tablist"
          aria-label="Mode pendaftaran dan portal"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'booking'}
            onClick={() => setTab('booking')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'booking'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Pendaftaran Online (4 Langkah)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'portal'}
            onClick={() => setTab('portal')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'portal'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Portal Pasien
          </button>
        </div>
      </div>

      {tab === 'booking' && (
        <div className="space-y-6">
          {/* Step Indicator */}
          <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {[
              { n: 1, label: '1. Pilih Poli' },
              { n: 2, label: '2. Tanggal & Slot' },
              { n: 3, label: '3. Data Pasien' },
              { n: 4, label: '4. Konfirmasi & Tiket' },
            ].map((item) => {
              const active = step === item.n;
              const passed = step > item.n || Boolean(createdTicket);
              return (
                <div
                  key={item.n}
                  className={`px-4 py-3 text-xs font-medium ${
                    active
                      ? 'bg-teal-50/70 text-teal-800'
                      : passed
                        ? 'text-emerald-700'
                        : 'text-slate-500'
                  }`}
                >
                  {item.label}
                </div>
              );
            })}
          </div>

          {createdTicket ? (
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {createdTicket.status === 'cancelled'
                        ? 'Pendaftaran Dibatalkan'
                        : 'E-Tiket Pendaftaran Klinik Salina Terbit'}
                    </span>
                  </div>
                  <h2 className="mt-1 font-mono text-2xl font-bold text-slate-900">
                    {createdTicket.pendaftaran?.kode_pendaftaran ?? '—'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Tunjukkan kode pendaftaran ini ke resepsionis saat tiba di klinik untuk validasi check-in.
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Nomor Antrean</div>
                  <div className="font-mono text-3xl font-bold tabular-nums text-teal-700">
                    {createdTicket.queue_code}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-slate-500">Pasien</div>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {createdTicket.patient
                      ? `${createdTicket.patient.first_name} ${createdTicket.patient.last_name}`
                      : '—'}
                  </div>
                  <div className="font-mono text-slate-500">{createdTicket.patient?.mrn ?? '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">Poli &amp; Dokter</div>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {createdTicket.department?.name ?? '—'}
                  </div>
                  <div className="text-slate-600">
                    {createdTicket.doctor?.name ?? '—'} · {createdTicket.lokasi ?? 'Ruang Poli'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Jadwal Kunjungan</div>
                  <div className="mt-0.5 font-mono font-medium text-slate-900">
                    {formatShortDate(createdTicket.queue_date)}
                    {createdTicket.jam_kunjungan
                      ? ` · ${createdTicket.jam_kunjungan.mulai}–${createdTicket.jam_kunjungan.selesai}`
                      : ''}
                  </div>
                  <div className="text-amber-700 font-medium">
                    {createdTicket.pendaftaran?.status_pendaftaran === 'menunggu'
                      ? 'Menunggu Validasi Check-In Resepsionis'
                      : createdTicket.pendaftaran?.status_pendaftaran ?? ''}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const rm = createdTicket.patient?.mrn ?? '';
                      const dob = createdTicket.patient?.dob ?? '';
                      setPortalIdentitas(createdTicket.pendaftaran?.kode_pendaftaran || rm);
                      setPortalDob(dob);
                      setTab('portal');
                      if (rm && dob) {
                        void runPortalLogin(createdTicket.pendaftaran?.kode_pendaftaran || rm, dob);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800"
                  >
                    <span>Pantau di Portal Pasien</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {createdTicket.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={handleCancelCreatedTicket}
                      className="rounded-md border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Batalkan Pendaftaran
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={resetWizard}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                >
                  Buat Pendaftaran Lain
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* Step 1: Pilih Layanan */}
              {step === 1 && (
                <section className="rounded-lg border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-3.5">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Langkah 1 · Pilih Layanan Poliklinik
                    </h2>
                    <p className="text-xs text-slate-500">
                      Pilih poli tujuan untuk melihat jadwal dokter dan kuota slot yang tersedia.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    {layananList.map((lay) => (
                      <button
                        key={lay.id}
                        type="button"
                        disabled={loadingBookingStep}
                        onClick={() => void handleSelectLayanan(lay.id)}
                        className="flex flex-col justify-between p-5 text-left transition-colors hover:bg-teal-50/40"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-teal-700">
                              KODE {lay.kode_antrian}
                            </span>
                            {lay.jam_hari_ini && (
                              <span className="font-mono text-xs text-slate-500">
                                {lay.jam_hari_ini.mulai}–{lay.jam_hari_ini.selesai}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 text-base font-semibold text-slate-900">{lay.nama}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {lay.deskripsi}
                          </p>
                        </div>
                        <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                          <span>Pilih Poli</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Step 2: Tanggal, Dokter, Slot */}
              {step === 2 && (
                <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Langkah 2 · Pilih Tanggal, Dokter &amp; Slot ({selectedLayanan?.nama})
                      </h2>
                      <p className="text-xs text-slate-500">
                        Slot waktu berdurasi 30 menit diperbarui secara langsung.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ganti Poli</span>
                    </button>
                  </div>

                  {/* Tanggal pills/buttons */}
                  <div>
                    <p className="mb-2 text-xs font-medium text-slate-700">Tanggal Kunjungan</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                      {tanggalList.map((tgl) => {
                        const active = tgl.tanggal === selectedTanggal;
                        return (
                          <button
                            key={tgl.tanggal}
                            type="button"
                            onClick={() => void handleSelectTanggal(tgl.tanggal)}
                            className={`rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                              active
                                ? 'border-teal-700 bg-teal-50/70 text-teal-900'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="font-medium">{tgl.hari}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {formatShortDate(tgl.tanggal)}
                            </div>
                            <div
                              className={`mt-1 text-[11px] ${
                                tgl.tersedia ? 'text-emerald-700 font-medium' : 'text-slate-400'
                              }`}
                            >
                              {tgl.label}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dokter */}
                  <div>
                    <p className="mb-2 text-xs font-medium text-slate-700">Dokter &amp; Ruang Praktik</p>
                    {loadingBookingStep ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500 py-3">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Memuat jadwal dokter...</span>
                      </div>
                    ) : dokterList.length === 0 ? (
                      <p className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                        Tidak ada jadwal praktik dokter pada tanggal ini. Silakan pilih tanggal lain.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {dokterList.map((doc) => {
                          const active = doc.id_jadwal === selectedJadwalId;
                          return (
                            <button
                              key={doc.id_jadwal}
                              type="button"
                              onClick={() => void handleSelectJadwal(doc.id_jadwal)}
                              className={`rounded-md border p-3.5 text-left transition-colors ${
                                active
                                  ? 'border-teal-700 bg-teal-50/60'
                                  : 'border-slate-200 bg-white hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-semibold text-slate-900">
                                    {doc.dokter.nama}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {doc.dokter.spesialisasi} · {doc.lokasi}
                                  </div>
                                </div>
                                <span className="font-mono text-xs font-medium text-teal-700">
                                  {doc.jumlah_slot_tersedia} slot
                                </span>
                              </div>
                              <div className="mt-2 font-mono text-xs text-slate-600">
                                Praktik {doc.jam_praktik.mulai}–{doc.jam_praktik.selesai}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Slots */}
                  {selectedJadwalId && (
                    <div>
                      <p className="mb-2 text-xs font-medium text-slate-700">Pilih Jam Kunjungan</p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                        {slotList.map((sl) => {
                          const active = sl.id_slot === selectedSlotId;
                          return (
                            <button
                              key={sl.id_slot}
                              type="button"
                              disabled={!sl.bisa_dipilih}
                              onClick={() => setSelectedSlotId(sl.id_slot)}
                              className={`rounded-md border px-2.5 py-2 text-center font-mono text-xs transition-colors ${
                                !sl.bisa_dipilih
                                  ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400'
                                  : active
                                    ? 'border-teal-700 bg-teal-700 text-white font-semibold'
                                    : 'border-slate-200 bg-white text-slate-800 hover:border-teal-600'
                              }`}
                            >
                              {sl.mulai}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={!selectedSlotId}
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      <span>Lanjut Data Pasien</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </section>
              )}

              {/* Step 3: Pasien Lama / Pasien Baru */}
              {step === 3 && (
                <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Langkah 3 · Identitas Pasien
                      </h2>
                      <p className="text-xs text-slate-500">
                        Gunakan Nomor Rekam Medis jika sudah pernah berobat, atau daftar sebagai pasien baru.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ubah Jadwal</span>
                    </button>
                  </div>

                  <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => setJenisPasien('pasien_lama')}
                      className={`rounded px-4 py-1.5 text-xs font-medium ${
                        jenisPasien === 'pasien_lama'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Pasien Lama (Punya RM)
                    </button>
                    <button
                      type="button"
                      onClick={() => setJenisPasien('pasien_baru')}
                      className={`rounded px-4 py-1.5 text-xs font-medium ${
                        jenisPasien === 'pasien_baru'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Pasien Baru
                    </button>
                  </div>

                  {jenisPasien === 'pasien_lama' ? (
                    <div className="space-y-4">
                      <form onSubmit={handleVerifyExistingPatient} className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-end">
                        <div>
                          <label htmlFor="lama-rm" className="mb-1 block text-xs font-medium text-slate-700">
                            Nomor Rekam Medis *
                          </label>
                          <input
                            id="lama-rm"
                            value={lamaRm}
                            onChange={(e) => {
                              setLamaRm(e.target.value);
                              setVerifiedProfile(null);
                            }}
                            placeholder="RM-000001"
                            className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="lama-dob" className="mb-1 block text-xs font-medium text-slate-700">
                            Tanggal Lahir *
                          </label>
                          <input
                            id="lama-dob"
                            type="date"
                            value={lamaDob}
                            onChange={(e) => {
                              setLamaDob(e.target.value);
                              setVerifiedProfile(null);
                            }}
                            className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={verifyingPatient}
                            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                          >
                            {verifyingPatient && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            <span>Verifikasi RM</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLamaRm('RM-000002');
                              setLamaDob('1986-08-18');
                              setVerifiedProfile(null);
                            }}
                            className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
                          >
                            Isi Demo
                          </button>
                        </div>
                      </form>

                      {verifiedProfile && (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-slate-800">
                          <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                            <UserCheck className="h-4 w-4" aria-hidden="true" />
                            <span>Pasien Terverifikasi</span>
                          </div>
                          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <div>
                              <span className="text-slate-500">Nama:</span>{' '}
                              <span className="font-medium">{verifiedProfile.nama_lengkap}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">Telepon:</span>{' '}
                              <span className="font-mono">{verifiedProfile.nomor_telepon_samar ?? '—'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">Penjamin:</span>{' '}
                              <span className="font-mono">
                                {verifiedProfile.punya_bpjs
                                  ? `BPJS (${verifiedProfile.bpjs_samar})`
                                  : 'Umum / Asuransi Lain'}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="baru-nama" className="mb-1 block text-xs font-medium text-slate-700">
                          Nama Lengkap *
                        </label>
                        <input
                          id="baru-nama"
                          value={baruNama}
                          onChange={(e) => setBaruNama(e.target.value)}
                          placeholder="Nama lengkap sesuai KTP"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="baru-dob" className="mb-1 block text-xs font-medium text-slate-700">
                          Tanggal Lahir *
                        </label>
                        <input
                          id="baru-dob"
                          type="date"
                          value={baruDob}
                          onChange={(e) => setBaruDob(e.target.value)}
                          className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="baru-jk" className="mb-1 block text-xs font-medium text-slate-700">
                          Jenis Kelamin *
                        </label>
                        <select
                          id="baru-jk"
                          value={baruJk}
                          onChange={(e) => setBaruJk(e.target.value as 'laki-laki' | 'perempuan')}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                        >
                          <option value="laki-laki">Laki-laki</option>
                          <option value="perempuan">Perempuan</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="baru-telp" className="mb-1 block text-xs font-medium text-slate-700">
                          Nomor WhatsApp / HP *
                        </label>
                        <input
                          id="baru-telp"
                          value={baruTelepon}
                          onChange={(e) => setBaruTelepon(e.target.value)}
                          placeholder="081234567890"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="baru-nik" className="mb-1 block text-xs font-medium text-slate-700">
                          NIK (16 digit, opsional)
                        </label>
                        <input
                          id="baru-nik"
                          value={baruNik}
                          onChange={(e) => setBaruNik(e.target.value)}
                          placeholder="3174..."
                          className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="baru-bpjs" className="mb-1 block text-xs font-medium text-slate-700">
                          Nomor BPJS (13 digit, opsional)
                        </label>
                        <input
                          id="baru-bpjs"
                          value={baruBpjs}
                          onChange={(e) => setBaruBpjs(e.target.value)}
                          placeholder="000..."
                          className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="baru-alamat" className="mb-1 block text-xs font-medium text-slate-700">
                          Alamat Domisili *
                        </label>
                        <input
                          id="baru-alamat"
                          value={baruAlamat}
                          onChange={(e) => setBaruAlamat(e.target.value)}
                          placeholder="Alamat lengkap saat ini"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={
                        jenisPasien === 'pasien_lama'
                          ? !verifiedProfile
                          : !baruNama.trim() || !baruDob || !baruTelepon.trim() || !baruAlamat.trim()
                      }
                      onClick={() => setStep(4)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      <span>Tinjau &amp; Konfirmasi</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </section>
              )}

              {/* Step 4: Konfirmasi */}
              {step === 4 && (
                <section className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Langkah 4 · Konfirmasi Pendaftaran Online
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  <form onSubmit={handleSubmitRegistration} className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 gap-4 rounded-md border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
                      <div>
                        <div className="text-slate-500">Poli &amp; Dokter</div>
                        <div className="mt-0.5 font-semibold text-slate-900">{selectedLayanan?.nama}</div>
                        <div className="text-slate-600">{selectedDokter?.dokter.nama}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Waktu Kunjungan</div>
                        <div className="mt-0.5 font-mono font-semibold text-slate-900">
                          {formatShortDate(selectedTanggal)}
                        </div>
                        <div className="font-mono text-slate-600">
                          {selectedSlot?.mulai}–{selectedSlot?.selesai} · {selectedDokter?.lokasi}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Pasien</div>
                        <div className="mt-0.5 font-semibold text-slate-900">
                          {jenisPasien === 'pasien_lama' ? verifiedProfile?.nama_lengkap : baruNama}
                        </div>
                        <div className="font-mono text-slate-600">
                          {jenisPasien === 'pasien_lama' ? verifiedProfile?.nomor_rekam_medis : 'Pasien Baru'}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="booking-keluhan" className="mb-1 block text-xs font-medium text-slate-700">
                        Keluhan Utama (opsional)
                      </label>
                      <textarea
                        id="booking-keluhan"
                        rows={2}
                        value={keluhan}
                        onChange={(e) => setKeluhan(e.target.value)}
                        placeholder="mis. Sakit tenggorokan dan batuk sejak 2 hari"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={persetujuan}
                        onChange={(e) => setPersetujuan(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span>
                        Saya menyatakan data yang diisi benar dan menyetujui penggunaan data untuk pelayanan Klinik Salina.
                      </span>
                    </label>

                    <div className="flex justify-end border-t border-slate-100 pt-4">
                      <button
                        type="submit"
                        disabled={submittingBooking}
                        className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                      >
                        {submittingBooking ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Terbitkan Kode Booking &amp; Antrean</span>
                      </button>
                    </div>
                  </form>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'portal' && (
        <div className="space-y-6">
          {!portalSession ? (
            <section className="mx-auto max-w-xl rounded-lg border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Masuk Portal Pasien</h2>
              <p className="mt-1 text-xs text-slate-600">
                Masukkan Nomor Rekam Medis (mis. RM-000001) atau Kode Pendaftaran (SLN-...) beserta Tanggal Lahir Anda.
              </p>

              <form onSubmit={handlePortalSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="portal-id" className="mb-1 block text-xs font-medium text-slate-700">
                    Nomor RM / Kode Booking
                  </label>
                  <input
                    id="portal-id"
                    required
                    value={portalIdentitas}
                    onChange={(e) => setPortalIdentitas(e.target.value)}
                    placeholder="RM-000001 atau SLN-..."
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="portal-dob" className="mb-1 block text-xs font-medium text-slate-700">
                    Tanggal Lahir
                  </label>
                  <input
                    id="portal-dob"
                    type="date"
                    required
                    value={portalDob}
                    onChange={(e) => setPortalDob(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPortalIdentitas('RM-000001');
                      setPortalDob('1990-05-14');
                      void runPortalLogin('RM-000001', '1990-05-14');
                    }}
                    className="text-xs font-medium text-teal-700 hover:underline"
                  >
                    Masuk Demo (Raka Wijaya · RM-000001)
                  </button>
                  <button
                    type="submit"
                    disabled={portalLoading}
                    className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {portalLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Lihat Status Antrean</span>
                  </button>
                </div>
              </form>
            </section>
          ) : (
            <div className="space-y-6">
              {/* Patient Portal Header */}
              <section className="rounded-lg border border-slate-200 bg-white p-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-xs text-teal-700 font-medium">
                    {portalSession.pasien.nomor_rekam_medis}
                  </div>
                  <h2 className="mt-0.5 text-xl font-semibold text-slate-900">
                    {portalSession.pasien.nama_lengkap}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span>Tgl Lahir {formatShortDate(portalSession.pasien.tanggal_lahir)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{portalSession.pasien.nomor_telepon_samar ?? '—'}</span>
                    {portalSession.pasien.punya_bpjs && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">BPJS {portalSession.pasien.bpjs_samar}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPortalSession(null)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </section>

              {/* Active Queue Status */}
              {portalSession.aktif ? (
                <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500">Kunjungan Aktif</p>
                      <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                        {portalSession.aktif.department?.name} · {portalSession.aktif.doctor?.name ?? 'Dokter'}
                      </h3>
                      <p className="mt-0.5 font-mono text-xs text-slate-600">
                        Booking {portalSession.aktif.pendaftaran?.kode_pendaftaran ?? '—'} ·{' '}
                        {portalSession.aktif.jam_kunjungan
                          ? `${portalSession.aktif.jam_kunjungan.mulai}–${portalSession.aktif.jam_kunjungan.selesai}`
                          : formatShortDate(portalSession.aktif.queue_date)}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-3xl font-bold tabular-nums text-teal-700">
                        {portalSession.aktif.queue_code}
                      </div>
                      <div className={`text-xs ${QUEUE_STATUS_TEXT[portalSession.aktif.status].cls}`}>
                        {QUEUE_STATUS_TEXT[portalSession.aktif.status].label}
                      </div>
                    </div>
                  </div>

                  {portalSession.posisi && (
                    <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      <div className="px-4 py-3">
                        <div className="text-xs text-slate-500">Antrean Sebelum Anda</div>
                        <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-900">
                          {portalSession.posisi.sebelum_anda} pasien
                        </div>
                      </div>
                      <div className="px-4 py-3">
                        <div className="text-xs text-slate-500">Sedang Dipanggil</div>
                        <div className="mt-0.5 font-mono text-sm font-medium text-amber-700">
                          {portalSession.posisi.sedang_dipanggil.join(', ') || '—'}
                        </div>
                      </div>
                      <div className="px-4 py-3">
                        <div className="text-xs text-slate-500">Sedang Diperiksa</div>
                        <div className="mt-0.5 font-mono text-sm font-medium text-teal-700">
                          {portalSession.posisi.sedang_diperiksa.join(', ') || '—'}
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              ) : (
                <section className="rounded-lg border border-slate-200 bg-white p-5 text-xs text-slate-600">
                  Tidak ada antrean kunjungan aktif hari ini. Anda dapat membuat pendaftaran baru di tab Pendaftaran Online.
                </section>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Visit history */}
                <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Riwayat Pendaftaran &amp; Antrean</h3>
                      <p className="text-xs text-slate-500">
                        Total {portalSession.ringkasan.total} · Selesai {portalSession.ringkasan.selesai} · Batal {portalSession.ringkasan.dibatalkan}
                      </p>
                    </div>
                    <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </div>
                  <div className="divide-y divide-slate-100">
                    {portalSession.kunjungan.map((visit) => (
                      <div key={visit.id} className="flex items-start justify-between gap-4 px-5 py-3.5 text-xs">
                        <div>
                          <div className="font-mono font-semibold text-slate-900">
                            {visit.queue_code} · {visit.pendaftaran?.kode_pendaftaran ?? 'Loket'}
                          </div>
                          <div className="mt-0.5 text-slate-600">
                            {visit.department?.name} · {visit.doctor?.name ?? 'Dokter'}
                          </div>
                          {visit.visit_reason && (
                            <div className="mt-0.5 text-slate-500">{visit.visit_reason}</div>
                          )}
                        </div>
                        <div className="text-right whitespace-nowrap">
                          <div className={QUEUE_STATUS_TEXT[visit.status].cls}>
                            {QUEUE_STATUS_TEXT[visit.status].label}
                          </div>
                          <div className="mt-0.5 flex items-center justify-end gap-1 font-mono text-[11px] text-slate-400">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {formatShortDate(visit.queue_date)} {formatTime(visit.created_at)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Ajukan Perubahan Data */}
                <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
                  <h3 className="text-sm font-semibold text-slate-900">Ajukan Perubahan Data Pasien</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Perubahan alamat, nomor WhatsApp, atau nomor BPJS akan diverifikasi petugas resepsionis (Task).
                  </p>
                  <form onSubmit={handleSendChangeRequest} className="mt-4 space-y-3">
                    <textarea
                      rows={4}
                      value={changeRequestMsg}
                      onChange={(e) => setChangeRequestMsg(e.target.value)}
                      placeholder="Tuliskan data yang ingin diperbarui, misalnya nomor telepon baru atau alamat domisili terbaru..."
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sendingChangeReq}
                      className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      {sendingChangeReq ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Kirim Pengajuan</span>
                    </button>
                  </form>
                </section>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
