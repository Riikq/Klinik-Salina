import {
  Activity,
  Ambulance,
  BedDouble,
  CalendarPlus,
  Code2,
  ListOrdered,
  Scissors,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { AppView, StaffUser } from '../types/clinic';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  staff: StaffUser[];
  activeProviderId: number;
  onChangeProvider: (id: number) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  waitingCount: number;
  encounterOrigin?: 'queue' | 'patients';
}

interface NavGroup {
  label: string;
  items: Array<{
    id: AppView;
    label: string;
    icon: typeof ListOrdered;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Antrean & Pendaftaran',
    items: [
      { id: 'queue', label: 'Antrean & Check-In', icon: ListOrdered },
      { id: 'booking', label: 'Daftar Online & Portal', icon: CalendarPlus },
    ],
  },
  {
    label: 'Pelayanan Medis',
    items: [
      { id: 'igd', label: 'IGD & Triase', icon: Ambulance },
      { id: 'rawat-jalan', label: 'Poli Rawat Jalan', icon: UserCheck },
      { id: 'rawat-inap', label: 'Rawat Inap & Bed', icon: BedDouble },
      { id: 'ruang-operasi', label: 'Ruang Operasi (OK)', icon: Scissors },
    ],
  },
  {
    label: 'Rekam Medis & Sistem',
    items: [
      { id: 'patients', label: 'Pasien & Rekam Medis', icon: Users },
      { id: 'services', label: 'Katalog Tarif', icon: Stethoscope },
      { id: 'hak-akses', label: 'Hak Akses & Audit', icon: ShieldCheck },
      { id: 'api', label: 'API & Kode Laravel', icon: Code2 },
    ],
  },
];

export function Sidebar({
  activeView,
  onSelectView,
  staff,
  activeProviderId,
  onChangeProvider,
  mobileOpen,
  onCloseMobile,
  waitingCount,
  encounterOrigin = 'queue',
}: SidebarProps) {
  const isNavActive = (id: AppView) => {
    if (activeView === 'patient-chart' && id === 'patients') {
      return true;
    }
    if (activeView === 'encounter' && id === encounterOrigin) {
      return true;
    }
    return activeView === id;
  };

  const navContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <button
          type="button"
          onClick={() => {
            onSelectView('queue');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
        >
          <Activity className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Klinik Salina
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Navigasi utama klinik" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      onCloseMobile();
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      active
                        ? 'bg-teal-50 text-teal-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'queue' && waitingCount > 0 && (
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        {waitingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 px-4 py-4">
        <label
          htmlFor="active-provider-select"
          className="block text-xs font-medium text-slate-500 mb-1.5"
        >
          Pengguna / Klinisi Aktif
        </label>
        <select
          id="active-provider-select"
          value={activeProviderId}
          onChange={(e) => onChangeProvider(Number(e.target.value))}
          className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
        >
          {staff.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name} · {member.jabatan}
            </option>
          ))}
        </select>
        <p className="mt-2 text-[11px] text-slate-500">
          Antrean · Pelayanan · OpenEMR
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">{navContent}</aside>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
