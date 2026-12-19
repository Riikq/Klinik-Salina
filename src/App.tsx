/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { clinicApi, setActiveStaffId } from './lib/api';
import { Sidebar } from './components/Sidebar';
import { QueueView } from './components/QueueView';
import { OnlineBookingPortalView } from './components/OnlineBookingPortalView';
import { IgdView } from './components/IgdView';
import { RawatJalanView } from './components/RawatJalanView';
import { RawatInapBedView } from './components/RawatInapBedView';
import { RuangOperasiView } from './components/RuangOperasiView';
import { PatientsView } from './components/PatientsView';
import { PatientChartView } from './components/PatientChartView';
import { EncounterView } from './components/EncounterView';
import { ServicesView } from './components/ServicesView';
import { HakAksesAuditView } from './components/HakAksesAuditView';
import { ApiExplorerView } from './components/ApiExplorerView';
import type {
  AppView,
  ClinicLocation,
  Department,
  MedicalService,
  MedicationCatalogItem,
  Patient,
  QueueEntry,
  StaffUser,
} from './types/clinic';

interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

const VIEW_LABELS: Record<AppView, string> = {
  queue: 'Antrean & Check-In',
  booking: 'Pendaftaran Online & Portal Pasien',
  igd: 'IGD & Triase Darurat',
  'rawat-jalan': 'Poliklinik Rawat Jalan',
  'rawat-inap': 'Rawat Inap & Kamar Bed',
  'ruang-operasi': 'Ruang Operasi (OK)',
  patients: 'Pasien & Rekam Medis',
  'patient-chart': 'Pasien / Rekam Medis OpenEMR',
  encounter: 'Catatan Kunjungan OpenEMR',
  services: 'Katalog Tarif Layanan',
  'hak-akses': 'Hak Akses & Audit Log Medis',
  api: 'API & Kode Laravel',
};

export default function App() {
  const [view, setView] = useState<AppView>('queue');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [locations, setLocations] = useState<ClinicLocation[]>([]);
  const [medications, setMedications] = useState<MedicationCatalogItem[]>([]);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [activeProviderId, setActiveProviderId] = useState<number>(1);
  const [today, setToday] = useState<string>(new Date().toISOString().slice(0, 10));

  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [queues, setQueues] = useState<QueueEntry[]>([]);
  const [services, setServices] = useState<MedicalService[]>([]);

  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [selectedEncounterId, setSelectedEncounterId] = useState<number | null>(null);
  const [encounterOrigin, setEncounterOrigin] = useState<'queue' | 'patients'>('queue');
  const hasSearchedRef = useRef(false);

  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const handleChangeProvider = useCallback((id: number) => {
    setActiveProviderId(id);
    setActiveStaffId(id);
  }, []);

  const refreshMeta = useCallback(async () => {
    const metaRes = await clinicApi.getMeta();
    setDepartments(metaRes.departments);
    setLocations(metaRes.locations);
    setMedications(metaRes.medications);
    setStaff(metaRes.staff);
    setToday(metaRes.today);
  }, []);

  const refreshPatients = useCallback(async (search?: string) => {
    const res = await clinicApi.listPatients(search);
    setPatients(res.data);
  }, []);

  const refreshQueues = useCallback(async () => {
    const res = await clinicApi.listQueues();
    setQueues(res.data);
  }, []);

  const refreshServices = useCallback(async () => {
    const res = await clinicApi.listServices({ active_only: false });
    setServices(res.data);
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      setBootLoading(true);
      setBootError(null);
      try {
        const [metaRes, patientsRes, queuesRes, servicesRes] = await Promise.all([
          clinicApi.getMeta(),
          clinicApi.listPatients(),
          clinicApi.listQueues(),
          clinicApi.listServices({ active_only: false }),
        ]);
        if (!active) return;
        setDepartments(metaRes.departments);
        setLocations(metaRes.locations);
        setMedications(metaRes.medications);
        setStaff(metaRes.staff);
        setToday(metaRes.today);
        if (metaRes.staff[0]) {
          setActiveProviderId(metaRes.staff[0].id);
          setActiveStaffId(metaRes.staff[0].id);
        }
        setPatients(patientsRes.data);
        setQueues(queuesRes.data);
        setServices(servicesRes.data);
      } catch (err) {
        if (!active) return;
        setBootError(
          err instanceof Error ? err.message : 'Tidak dapat terhubung ke API klinik.',
        );
      } finally {
        if (active) setBootLoading(false);
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Debounced server-side patient search (skips initial mount fetch)
  useEffect(() => {
    if (bootLoading) return;
    if (!hasSearchedRef.current) {
      hasSearchedRef.current = true;
      return;
    }
    const handle = window.setTimeout(() => {
      void refreshPatients(patientSearch);
    }, 180);
    return () => window.clearTimeout(handle);
  }, [patientSearch, bootLoading, refreshPatients]);

  const waitingCount = queues.filter((q) => q.status === 'waiting').length;
  const activeClinician = staff.find((s) => s.id === activeProviderId);

  const handleOpenPatientChart = (patientId: number) => {
    setSelectedPatientId(patientId);
    setView('patient-chart');
  };

  const handleOpenEncounter = (encounterId: number, origin: 'queue' | 'patients' = 'queue') => {
    setSelectedEncounterId(encounterId);
    setEncounterOrigin(origin);
    setView('encounter');
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeView={view}
        onSelectView={setView}
        staff={staff}
        activeProviderId={activeProviderId}
        onChangeProvider={handleChangeProvider}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        waitingCount={waitingCount}
        encounterOrigin={encounterOrigin}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm font-medium text-slate-600">
              <span>Klinik Salina</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="text-slate-900">
                {view === 'encounter'
                  ? encounterOrigin === 'patients'
                    ? 'Pasien / Catatan Kunjungan'
                    : 'Pelayanan / Catatan Kunjungan'
                  : VIEW_LABELS[view]}
              </span>
            </div>
          </div>

          <div className="hidden items-center gap-2 text-xs text-slate-600 sm:flex whitespace-nowrap shrink-0">
            <span className="font-medium text-slate-800">
              {activeClinician?.name ?? 'Klinisi'}
            </span>
            {activeClinician?.jabatan && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500">{activeClinician.jabatan}</span>
              </>
            )}
            {activeClinician?.license_number && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-500">
                  {activeClinician.license_number}
                </span>
              </>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {bootError && (
            <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {bootError}
            </div>
          )}

          {view === 'queue' && (
            <QueueView
              queues={queues}
              departments={departments}
              patients={patients}
              staff={staff}
              activeProviderId={activeProviderId}
              today={today}
              loading={bootLoading}
              onRefresh={refreshQueues}
              onOpenEncounter={(id) => handleOpenEncounter(id, 'queue')}
              onOpenPatientChart={handleOpenPatientChart}
              onNotify={notify}
            />
          )}

          {view === 'booking' && (
            <OnlineBookingPortalView
              onBookingCreated={async () => {
                await refreshQueues();
                await refreshPatients(patientSearch);
              }}
              onNotify={notify}
            />
          )}

          {view === 'igd' && (
            <IgdView
              patients={patients}
              activeClinician={activeClinician}
              onOpenPatientChart={handleOpenPatientChart}
              onOpenEncounter={(id) => handleOpenEncounter(id, 'queue')}
              onNotify={notify}
            />
          )}

          {view === 'rawat-jalan' && (
            <RawatJalanView
              queues={queues}
              departments={departments}
              medications={medications}
              activeProviderId={activeProviderId}
              onRefreshQueues={refreshQueues}
              onOpenEncounter={(id) => handleOpenEncounter(id, 'queue')}
              onOpenPatientChart={handleOpenPatientChart}
              onNotify={notify}
            />
          )}

          {view === 'rawat-inap' && (
            <RawatInapBedView
              patients={patients}
              onOpenPatientChart={handleOpenPatientChart}
              onOpenEncounter={(id) => handleOpenEncounter(id, 'queue')}
              onNotify={notify}
            />
          )}

          {view === 'ruang-operasi' && (
            <RuangOperasiView
              patients={patients}
              staff={staff}
              locations={locations}
              today={today}
              onOpenPatientChart={handleOpenPatientChart}
              onOpenEncounter={(id) => handleOpenEncounter(id, 'queue')}
              onNotify={notify}
            />
          )}

          {view === 'patients' && (
            <PatientsView
              patients={patients}
              departments={departments}
              activeProviderId={activeProviderId}
              searchQuery={patientSearch}
              onSearchChange={setPatientSearch}
              onRefresh={() => refreshPatients(patientSearch)}
              onRefreshQueue={refreshQueues}
              onOpenChart={handleOpenPatientChart}
              onNotify={notify}
            />
          )}

          {view === 'patient-chart' && selectedPatientId !== null && (
            <PatientChartView
              patientId={selectedPatientId}
              departments={departments}
              activeProviderId={activeProviderId}
              onBack={() => setView('patients')}
              onOpenEncounter={(id) => handleOpenEncounter(id, 'patients')}
              onNotify={notify}
            />
          )}

          {view === 'encounter' && selectedEncounterId !== null && (
            <EncounterView
              encounterId={selectedEncounterId}
              servicesCatalog={services}
              activeProviderId={activeProviderId}
              backLabel={
                encounterOrigin === 'patients'
                  ? 'Kembali ke Rekam Medis'
                  : 'Kembali ke Antrean'
              }
              onBack={() => {
                if (encounterOrigin === 'patients' && selectedPatientId !== null) {
                  setView('patient-chart');
                } else {
                  setView('queue');
                }
              }}
              onOpenPatientChart={handleOpenPatientChart}
              onQueueChanged={refreshQueues}
              onNotify={notify}
            />
          )}

          {view === 'services' && (
            <ServicesView
              services={services}
              onRefresh={refreshServices}
              onNotify={notify}
            />
          )}

          {view === 'hak-akses' && (
            <HakAksesAuditView
              activeClinician={activeClinician}
              onStaffUpdated={refreshMeta}
              onNotify={notify}
            />
          )}

          {view === 'api' && <ApiExplorerView onNotify={notify} />}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-md border px-4 py-3 text-sm shadow-md ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-slate-200 bg-slate-900 text-white'
          }`}
        >
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
