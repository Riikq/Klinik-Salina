import { useState, type FormEvent } from 'react';
import { FolderOpen, Loader2, Search, UserPlus } from 'lucide-react';
import { clinicApi } from '../lib/api';
import { calculateAge, formatShortDate } from '../lib/clinicMath';
import type { Department, Gender, Patient } from '../types/clinic';
import { Modal } from './Modal';

interface PatientsViewProps {
  patients: Patient[];
  departments: Department[];
  activeProviderId: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefresh: () => Promise<void>;
  onRefreshQueue: () => Promise<void>;
  onOpenChart: (patientId: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const GENDER_LABELS: Record<Gender, string> = {
  male: 'Laki-laki',
  female: 'Perempuan',
  other: 'Lainnya',
};

export function PatientsView({
  patients,
  departments,
  activeProviderId,
  searchQuery,
  onSearchChange,
  onRefresh,
  onRefreshQueue,
  onOpenChart,
  onNotify,
}: PatientsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queueingPatientId, setQueueingPatientId] = useState<number | null>(null);

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    national_id: '',
    dob: '',
    gender: 'male' as Gender,
    blood_type: '',
    phone: '',
    email: '',
    address: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    insurance_provider: '',
    insurance_number: '',
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.first_name.trim() || !form.last_name.trim() || !form.dob || !form.phone.trim()) {
      setError('Nama depan, nama belakang, tanggal lahir, dan nomor telepon wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await clinicApi.createPatient({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        national_id: form.national_id.trim() || null,
        dob: form.dob,
        gender: form.gender,
        blood_type: form.blood_type || null,
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        emergency_contact_name: form.emergency_contact_name.trim() || null,
        emergency_contact_phone: form.emergency_contact_phone.trim() || null,
        insurance_provider: form.insurance_provider.trim() || null,
        insurance_number: form.insurance_number.trim() || null,
      });
      await onRefresh();
      onNotify(`Pasien ${res.data.first_name} ${res.data.last_name} (${res.data.mrn}) terdaftar.`, 'success');
      setModalOpen(false);
      setForm({
        first_name: '',
        last_name: '',
        national_id: '',
        dob: '',
        gender: 'male',
        blood_type: '',
        phone: '',
        email: '',
        address: '',
        emergency_contact_name: '',
        emergency_contact_phone: '',
        insurance_provider: '',
        insurance_number: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan pasien.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickEnqueue = async (patient: Patient) => {
    setQueueingPatientId(patient.id);
    try {
      const res = await clinicApi.enqueuePatient({
        patient_id: patient.id,
        department_id: departments[0]?.id ?? 1,
        doctor_id: activeProviderId,
        priority: 'normal',
        visit_reason: 'Konsultasi rawat jalan',
      });
      await onRefreshQueue();
      onNotify(
        `${patient.first_name} ${patient.last_name} masuk antrean ${res.data.queue_code}.`,
        'success',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Tidak dapat memasukkan pasien ke antrean.', 'error');
    } finally {
      setQueueingPatientId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 font-mono">
            patient_data · {patients.length} data pasien
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Data Pasien
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Registrasi Pasien</span>
        </button>
      </div>

      {/* Search bar */}
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <label htmlFor="patient-search" className="sr-only">
          Cari pasien berdasarkan No. RM, nama, telepon, atau NIK
        </label>
        <input
          id="patient-search"
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari No. RM, nama, telepon, atau NIK..."
          className="w-full rounded-md border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
        />
      </div>

      {/* Registry table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="px-4 py-3">No. RM (MRN)</th>
              <th className="px-4 py-3">Nama Pasien</th>
              <th className="px-4 py-3">Demografi</th>
              <th className="px-4 py-3">Kontak</th>
              <th className="px-4 py-3">Penjamin / Asuransi</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {patients.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-slate-800">Pasien tidak ditemukan</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Coba kata kunci lain atau daftarkan pasien baru.
                  </p>
                </td>
              </tr>
            ) : (
              patients.map((patient) => (
                <tr key={patient.id} className="transition-colors hover:bg-slate-50/80">
                  <td className="px-4 py-3 align-top font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                    {patient.mrn}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <button
                      type="button"
                      onClick={() => onOpenChart(patient.id)}
                      className="font-medium text-slate-900 hover:text-teal-700 hover:underline text-left"
                    >
                      {patient.first_name} {patient.last_name}
                    </button>
                    {patient.national_id && (
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        NIK {patient.national_id}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top text-xs text-slate-700">
                    <div>
                      <span>{GENDER_LABELS[patient.gender]}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">{calculateAge(patient.dob)} thn</span>
                      {patient.blood_type && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono font-medium">{patient.blood_type}</span>
                        </>
                      )}
                    </div>
                    <div className="mt-0.5 text-slate-500">{formatShortDate(patient.dob)}</div>
                  </td>
                  <td className="px-4 py-3 align-top text-xs text-slate-700">
                    <div className="font-mono tabular-nums">{patient.phone}</div>
                    <div className="mt-0.5 text-slate-500 truncate max-w-[190px]">
                      {patient.email || '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top text-xs text-slate-700">
                    <div>{patient.insurance_provider || 'Umum / Tunai'}</div>
                    {patient.insurance_number && (
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {patient.insurance_number}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={queueingPatientId === patient.id}
                        onClick={() => handleQuickEnqueue(patient)}
                        className="rounded px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap disabled:opacity-60"
                      >
                        {queueingPatientId === patient.id ? 'Memproses...' : '+ Antrean'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenChart(patient.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-300 hover:text-teal-800 whitespace-nowrap shrink-0"
                      >
                        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Rekam Medis</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Registration Modal */}
      <Modal
        open={modalOpen}
        title="Registrasi Pasien Baru"
        subtitle="Membuat data pasien OpenEMR (patient_data) dengan Nomor Rekam Medis otomatis."
        onClose={() => setModalOpen(false)}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-first-name" className="mb-1 block text-xs font-medium text-slate-700">
                Nama Depan *
              </label>
              <input
                id="reg-first-name"
                required
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="reg-last-name" className="mb-1 block text-xs font-medium text-slate-700">
                Nama Belakang *
              </label>
              <input
                id="reg-last-name"
                required
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="reg-dob" className="mb-1 block text-xs font-medium text-slate-700">
                Tanggal Lahir *
              </label>
              <input
                id="reg-dob"
                type="date"
                required
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="reg-gender" className="mb-1 block text-xs font-medium text-slate-700">
                Jenis Kelamin *
              </label>
              <select
                id="reg-gender"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="male">Laki-laki</option>
                <option value="female">Perempuan</option>
                <option value="other">Lainnya</option>
              </select>
            </div>
            <div>
              <label htmlFor="reg-blood" className="mb-1 block text-xs font-medium text-slate-700">
                Golongan Darah
              </label>
              <select
                id="reg-blood"
                value={form.blood_type}
                onChange={(e) => setForm({ ...form, blood_type: e.target.value })}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="">Tidak diketahui</option>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-phone" className="mb-1 block text-xs font-medium text-slate-700">
                No. Telepon *
              </label>
              <input
                id="reg-phone"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0812-3456-7890"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="reg-nik" className="mb-1 block text-xs font-medium text-slate-700">
                NIK
              </label>
              <input
                id="reg-nik"
                value={form.national_id}
                onChange={(e) => setForm({ ...form, national_id: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="reg-address" className="mb-1 block text-xs font-medium text-slate-700">
                Alamat
              </label>
              <input
                id="reg-address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-ins-provider" className="mb-1 block text-xs font-medium text-slate-700">
                Penjamin / Asuransi
              </label>
              <input
                id="reg-ins-provider"
                value={form.insurance_provider}
                onChange={(e) => setForm({ ...form, insurance_provider: e.target.value })}
                placeholder="mis. BPJS Kesehatan"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="reg-ins-number" className="mb-1 block text-xs font-medium text-slate-700">
                Nomor Kartu Asuransi
              </label>
              <input
                id="reg-ins-number"
                value={form.insurance_number}
                onChange={(e) => setForm({ ...form, insurance_number: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
              <span>Simpan Pasien</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
