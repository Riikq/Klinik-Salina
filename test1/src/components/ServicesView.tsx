import { useMemo, useState, type FormEvent } from 'react';
import { Loader2, Pencil, Plus, Search } from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatCurrency } from '../lib/clinicMath';
import type { MedicalService, ServiceCategory } from '../types/clinic';
import { Modal } from './Modal';

interface ServicesViewProps {
  services: MedicalService[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  consultation: 'Konsultasi',
  laboratory: 'Laboratorium',
  procedure: 'Tindakan',
  radiology: 'Radiologi',
  nursing: 'Keperawatan',
};

const CATEGORIES: Array<{ id: 'all' | ServiceCategory; label: string }> = [
  { id: 'all', label: 'Semua Kategori' },
  { id: 'consultation', label: 'Konsultasi' },
  { id: 'laboratory', label: 'Laboratorium' },
  { id: 'procedure', label: 'Tindakan' },
  { id: 'radiology', label: 'Radiologi' },
  { id: 'nursing', label: 'Keperawatan' },
];

export function ServicesView({ services, onRefresh, onNotify }: ServicesViewProps) {
  const [category, setCategory] = useState<'all' | ServiceCategory>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MedicalService | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    code: '',
    name: '',
    category: 'consultation' as ServiceCategory,
    price: '',
    description: '',
    is_active: true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (category !== 'all' && s.category !== category) return false;
      if (q && !s.code.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [services, category, search]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      code: '',
      name: '',
      category: 'consultation',
      price: '',
      description: '',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (svc: MedicalService) => {
    setEditing(svc);
    setFormError(null);
    setForm({
      code: svc.code,
      name: svc.name,
      category: svc.category,
      price: String(svc.price),
      description: svc.description ?? '',
      is_active: svc.is_active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const numericPrice = Number(form.price);
    if (!form.code.trim() || !form.name.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setFormError('Kode, nama layanan, dan tarif tidak negatif wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await clinicApi.updateService(editing.id, {
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          category: form.category,
          price: numericPrice,
          description: form.description.trim() || null,
          is_active: form.is_active,
        });
        onNotify(`Layanan ${form.name.trim()} diperbarui.`, 'success');
      } else {
        await clinicApi.createService({
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          category: form.category,
          price: numericPrice,
          description: form.description.trim() || null,
          is_active: form.is_active,
        });
        onNotify(`Layanan ${form.code.trim().toUpperCase()} ditambahkan.`, 'success');
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan layanan medis.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            medical_services · Katalog Tarif Klinik
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Layanan Medis
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Layanan</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1"
          role="group"
          aria-label="Filter layanan berdasarkan kategori"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="service-search" className="sr-only">
            Cari layanan medis
          </label>
          <input
            id="service-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter kode atau nama layanan..."
            className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[700px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Nama Layanan</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3 text-right">Tarif</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Ubah</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                  Tidak ada layanan medis yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              filtered.map((svc) => (
                <tr key={svc.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                    {svc.code}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{svc.name}</div>
                    {svc.description && (
                      <div className="mt-0.5 text-xs text-slate-500">{svc.description}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {CATEGORY_LABELS[svc.category]}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-medium tabular-nums text-slate-900 whitespace-nowrap">
                    {formatCurrency(svc.price)}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className={svc.is_active ? 'text-emerald-700' : 'text-slate-400'}>
                      {svc.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(svc)}
                      aria-label={`Ubah ${svc.name}`}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ubah</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Layanan Medis' : 'Tambah Layanan Medis'}
        subtitle="Perubahan langsung berlaku untuk lembar biaya kunjungan berikutnya."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="svc-code" className="mb-1 block text-xs font-medium text-slate-700">
                Kode Layanan *
              </label>
              <input
                id="svc-code"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="mis. LAB-UA"
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="svc-category" className="mb-1 block text-xs font-medium text-slate-700">
                Kategori
              </label>
              <select
                id="svc-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ServiceCategory })}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="consultation">Konsultasi</option>
                <option value="procedure">Tindakan</option>
                <option value="laboratory">Laboratorium</option>
                <option value="radiology">Radiologi</option>
                <option value="nursing">Keperawatan</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="svc-name" className="mb-1 block text-xs font-medium text-slate-700">
              Nama Layanan *
            </label>
            <input
              id="svc-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="mis. Pemeriksaan Urinalisis Lengkap"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="svc-price" className="mb-1 block text-xs font-medium text-slate-700">
              Tarif (Rp) *
            </label>
            <input
              id="svc-price"
              type="number"
              min={0}
              required
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="svc-desc" className="mb-1 block text-xs font-medium text-slate-700">
              Deskripsi
            </label>
            <textarea
              id="svc-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span>Aktif di pilihan lembar biaya kunjungan</span>
          </label>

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
              <span>{editing ? 'Simpan Perubahan' : 'Buat Layanan'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
