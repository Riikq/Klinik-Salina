import { useCallback, useEffect, useState } from 'react';
import { History, Loader2, Save, ShieldCheck } from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatShortDate, formatTime } from '../lib/clinicMath';
import type {
  AuditLogEntry,
  ModulePermissionKey,
  StaffUser,
} from '../types/clinic';

interface HakAksesAuditViewProps {
  activeClinician?: StaffUser;
  onStaffUpdated: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function HakAksesAuditView({
  activeClinician,
  onStaffUpdated,
  onNotify,
}: HakAksesAuditViewProps) {
  const [tab, setTab] = useState<'permissions' | 'audit'>('permissions');
  const [pegawai, setPegawai] = useState<Array<StaffUser & { manager: boolean }>>([]);
  const [catalog, setCatalog] = useState<
    Array<{ key: ModulePermissionKey; label: string; group: string }>
  >([]);
  const [draftPerms, setDraftPerms] = useState<Record<number, ModulePermissionKey[]>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [activityFilter, setActivityFilter] = useState('');

  const isActorManager = Boolean(
    activeClinician &&
      (activeClinician.role === 'manager' ||
        activeClinician.jabatan.toLowerCase().includes('manager')),
  );

  const loadHakAkses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await clinicApi.listHakAkses();
      setPegawai(res.data.pegawai);
      setCatalog(res.data.permissions_catalog);
      const map: Record<number, ModulePermissionKey[]> = {};
      for (const p of res.data.pegawai) {
        map[p.id] = p.permissions;
      }
      setDraftPerms(map);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat matriks hak akses.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await clinicApi.listAuditLogs(activityFilter || undefined, 80);
      setAuditLogs(res.data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat audit log.', 'error');
    }
  }, [activityFilter, onNotify]);

  useEffect(() => {
    void loadHakAkses();
    void loadAuditLogs();
  }, [loadHakAkses, loadAuditLogs]);

  const togglePerm = (userId: number, key: ModulePermissionKey) => {
    setDraftPerms((prev) => {
      const current = prev[userId] ?? [];
      const exists = current.includes(key);
      return {
        ...prev,
        [userId]: exists ? current.filter((k) => k !== key) : [...current, key],
      };
    });
  };

  const handleSaveUserPerms = async (userId: number) => {
    setSavingId(userId);
    try {
      const res = await clinicApi.updateHakAkses(userId, draftPerms[userId] ?? []);
      onNotify(res.message, 'success');
      await loadHakAkses();
      await onStaffUpdated();
      await loadAuditLogs();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui hak akses.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Tata Kelola Klinik · Kontrol Akses Per Modul &amp; Jejak Audit Klinis
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Hak Akses &amp; Audit Log Medis
          </h1>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('permissions')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium ${
              tab === 'permissions' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Hak Akses Pegawai
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium ${
              tab === 'audit' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Audit Log Medis ({auditLogs.length})
          </button>
        </div>
      </div>

      {tab === 'permissions' && (
        <div className="space-y-4">
          {!isActorManager && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              Pengguna aktif saat ini ({activeClinician?.name} · {activeClinician?.jabatan}) bukan Manager. Perubahan hak akses pegawai hanya dapat disimpan oleh akun Manager.
            </div>
          )}

          {loading ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Memuat daftar pegawai...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {pegawai.map((member) => {
                const locked =
                  member.manager || member.id === activeClinician?.id || !isActorManager;
                const currentPerms = draftPerms[member.id] ?? member.permissions;
                return (
                  <section
                    key={member.id}
                    className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-semibold text-slate-900">{member.name}</h2>
                          <span className="font-mono text-xs text-slate-500">
                            {member.license_number ?? ''}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {member.jabatan} · {member.email}
                        </p>
                      </div>

                      {member.manager ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          <span>Manager (Akses Penuh Otomatis)</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={locked || savingId === member.id}
                          onClick={() => void handleSaveUserPerms(member.id)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                          {savingId === member.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Simpan Izin</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {catalog.map((perm) => {
                        const checked = member.manager || currentPerms.includes(perm.key);
                        return (
                          <label
                            key={perm.key}
                            className={`flex items-start gap-2 rounded border px-3 py-2 text-xs ${
                              locked
                                ? 'border-slate-100 bg-slate-50/70 text-slate-500'
                                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={locked}
                              checked={checked}
                              onChange={() => togglePerm(member.id, perm.key)}
                              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-teal-700"
                            />
                            <div>
                              <div className="font-medium">{perm.label}</div>
                              <div className="font-mono text-[10px] text-slate-400">
                                {perm.group} · {perm.key}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <History className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>Audit Log Aktivitas Klinis (Append-Only)</span>
            </div>
            <select
              aria-label="Filter jenis aktivitas audit"
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">Semua Aktivitas</option>
              <option value="CREATE">CREATE</option>
              <option value="UPDATE">UPDATE</option>
              <option value="VALIDATE">VALIDATE</option>
              <option value="validasi_pendaftaran">validasi_pendaftaran</option>
              <option value="REJECTED">REJECTED</option>
              <option value="ACCESS_DENIED">ACCESS_DENIED</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Aktivitas &amp; Tabel</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                      {formatShortDate(log.waktu_aktivitas)} {formatTime(log.waktu_aktivitas)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {log.nama_pengguna}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`font-mono font-semibold ${
                          log.jenis_aktivitas === 'REJECTED' ||
                          log.jenis_aktivitas === 'ACCESS_DENIED'
                            ? 'text-red-700'
                            : 'text-teal-700'
                        }`}
                      >
                        {log.jenis_aktivitas}
                      </span>{' '}
                      <span className="font-mono text-slate-500">
                        · {log.nama_tabel}
                        {log.id_record ? `#${log.id_record}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{log.keterangan || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
