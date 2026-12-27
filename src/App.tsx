import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Activity,
  AlertTriangle,
  Droplets,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  createAlert,
  createMaintenanceTask,
  createZone,
  deleteAlert,
  deleteMaintenanceTask,
  deleteReading,
  deleteZoneCascade,
  ensureUserProfile,
  logReading,
  seedSampleNetwork,
  setAlertStatus,
  setMaintenanceStatus,
  updateZone,
  updateZoneValve,
  type AlertInput,
  type MaintenanceInput,
  type ZoneInput,
} from './lib/waterService';
import type {
  AlertStatus,
  MaintenanceStatus,
  MaintenanceTask,
  MetricType,
  NavSection,
  WaterAlert,
  WaterReading,
  WaterZone,
} from './types/water';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { OverviewView } from './components/OverviewView';
import { ZonesView } from './components/ZonesView';
import { ReadingsView } from './components/ReadingsView';
import { AlertsView } from './components/AlertsView';
import { MaintenanceView } from './components/MaintenanceView';
import { ZoneModal } from './components/ZoneModal';
import { ReadingModal } from './components/ReadingModal';

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'zones', label: 'Zones', icon: Network },
  { id: 'readings', label: 'Readings', icon: Activity },
  { id: 'alerts', label: 'Alerts', icon: AlertTriangle },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
];

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  zones: 'Distribution Zones',
  readings: 'Readings Logbook',
  alerts: 'Operational Alerts',
  maintenance: 'Maintenance Schedule',
};

function sortByCreatedDesc<T extends { createdAt?: { toMillis?: () => number } }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const am = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bm = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bm - am;
  });
}

function WaterWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [section, setSection] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [zones, setZones] = useState<WaterZone[]>([]);
  const [readings, setReadings] = useState<WaterReading[]>([]);
  const [alerts, setAlerts] = useState<WaterAlert[]>([]);
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<WaterZone | null>(null);
  const [readingModalOpen, setReadingModalOpen] = useState(false);
  const [readingDefaultZoneId, setReadingDefaultZoneId] = useState<string | null>(null);
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const showToast = (message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3600);
  };

  // Auth readiness listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void ensureUserProfile(nextUser).catch((err) => {
          console.error('Profile sync failed:', err);
        });
      } else {
        setZones([]);
        setReadings([]);
        setAlerts([]);
        setTasks([]);
        setLoadingData(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  // Bounded live listeners gated on authReady && uid
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingData(true);

    let readyCount = 0;
    const markReady = () => {
      readyCount += 1;
      if (readyCount >= 4) setLoadingData(false);
    };

    const onListenerError = (path: string) => (error: Error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    };

    const unsubZones = onSnapshot(
      query(collection(db, 'zones'), where('ownerId', '==', uid), limit(60)),
      (snap) => {
        const list: WaterZone[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterZone, 'id'>),
        }));
        list.sort((a, b) => a.code.localeCompare(b.code));
        setZones(list);
        markReady();
      },
      onListenerError('zones')
    );

    const unsubReadings = onSnapshot(
      query(collection(db, 'readings'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const list: WaterReading[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterReading, 'id'>),
        }));
        setReadings(sortByCreatedDesc(list));
        markReady();
      },
      onListenerError('readings')
    );

    const unsubAlerts = onSnapshot(
      query(collection(db, 'alerts'), where('ownerId', '==', uid), limit(80)),
      (snap) => {
        const list: WaterAlert[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterAlert, 'id'>),
        }));
        setAlerts(sortByCreatedDesc(list));
        markReady();
      },
      onListenerError('alerts')
    );

    const unsubTasks = onSnapshot(
      query(collection(db, 'maintenance'), where('ownerId', '==', uid), limit(80)),
      (snap) => {
        const list: MaintenanceTask[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MaintenanceTask, 'id'>),
        }));
        list.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
        setTasks(list);
        markReady();
      },
      onListenerError('maintenance')
    );

    return () => {
      unsubZones();
      unsubReadings();
      unsubAlerts();
      unsubTasks();
    };
  }, [authReady, uid]);

  const openAlertCount = useMemo(
    () => alerts.filter((a) => a.status !== 'resolved').length,
    [alerts]
  );

  // Handlers
  const handleSeedSample = async () => {
    if (!uid) return;
    setSeeding(true);
    try {
      await seedSampleNetwork(uid);
      showToast('Sample district network loaded.');
    } catch (err) {
      showToast(
        err instanceof Error ? 'Unable to load sample data.' : 'Unexpected error.',
        'error'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveZone = async (input: ZoneInput, editing: WaterZone | null) => {
    if (!uid) return;
    if (editing) {
      await updateZone(editing, input);
      showToast(`Updated ${input.name}.`);
    } else {
      await createZone(uid, input);
      showToast(`Created ${input.name}.`);
    }
  };

  const handleSaveValve = async (zone: WaterZone, valveOpenPct: number) => {
    await updateZoneValve(zone, valveOpenPct);
    showToast(`${zone.code} valve set to ${Math.round(valveOpenPct)}%.`);
  };

  const handleDeleteZone = async (zone: WaterZone) => {
    if (!uid) return;
    await deleteZoneCascade(uid, zone.id);
    showToast(`Removed ${zone.name}.`);
  };

  const handleLogReading = async (params: {
    zone: WaterZone;
    metricType: MetricType;
    value: number;
    note: string;
    autoFlagAlert: boolean;
  }) => {
    if (!uid) return;
    const res = await logReading(
      uid,
      params.zone,
      params.metricType,
      params.value,
      params.note,
      params.autoFlagAlert
    );
    showToast(
      res.alertCreated
        ? 'Reading saved and threshold alert raised.'
        : 'Reading saved to logbook.'
    );
  };

  const handleCreateAlert = async (input: AlertInput) => {
    if (!uid) return;
    await createAlert(uid, input);
    showToast('Alert created.');
  };

  const handleUpdateAlertStatus = async (alertId: string, status: AlertStatus) => {
    await setAlertStatus(alertId, status);
    showToast(`Alert marked ${status}.`);
  };

  const handleCreateTask = async (input: MaintenanceInput) => {
    if (!uid) return;
    await createMaintenanceTask(uid, input);
    showToast('Maintenance task scheduled.');
  };

  const handleUpdateTaskStatus = async (taskId: string, status: MaintenanceStatus) => {
    await setMaintenanceStatus(taskId, status);
    showToast(`Task updated to ${status.replace('_', ' ')}.`);
  };

  const openPrimaryAction = () => {
    if (section === 'readings') {
      setReadingDefaultZoneId(zones[0]?.id || null);
      setReadingModalOpen(true);
    } else if (section === 'alerts') {
      setAlertModalOpen(true);
    } else if (section === 'maintenance') {
      setTaskModalOpen(true);
    } else {
      setEditingZone(null);
      setZoneModalOpen(true);
    }
  };

  const primaryActionLabel =
    section === 'readings'
      ? 'Log Reading'
      : section === 'alerts'
      ? 'Raise Alert'
      : section === 'maintenance'
      ? 'Schedule Task'
      : 'Add Zone';

  const primaryActionDisabled =
    (section === 'readings' || section === 'alerts' || section === 'maintenance') &&
    zones.length === 0;

  if (fatalError) {
    throw fatalError;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center">
        <p className="text-sm text-slate-500">Loading Clearflow...</p>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[248px]">
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Droplets className="w-5 h-5 text-[#0B5CAD] shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Clearflow
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSection(id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#EBF3FB] text-[#0B5CAD]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </span>
              {id === 'alerts' && openAlertCount > 0 && (
                <span className="font-mono tabular-nums text-xs text-[#B91C1C]">
                  {openAlertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200">
        <div className="mb-3 min-w-0">
          <p className="text-sm font-medium text-slate-900 truncate">
            {user.displayName || 'Operator'}
          </p>
          <p className="text-xs text-slate-500 truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="relative z-10 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/35"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-5 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Clearflow</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-display text-base font-semibold text-slate-900 truncate">
                {SECTION_TITLES[section]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={openPrimaryAction}
            disabled={primaryActionDisabled}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            {primaryActionLabel}
          </button>
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-[1360px] w-full mx-auto">
          {toast && (
            <div
              role="status"
              className={`mb-5 px-4 py-2.5 text-sm rounded-md border flex items-center justify-between gap-3 ${
                toast.tone === 'error'
                  ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                  : 'bg-[#EBF3FB] border-[#C5DCF3] text-[#0B5CAD]'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loadingData ? (
            <div className="space-y-5">
              <div className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : section === 'overview' ? (
            <OverviewView
              zones={zones}
              readings={readings}
              alerts={alerts}
              tasks={tasks}
              seeding={seeding}
              onSeedSample={handleSeedSample}
              onNavigate={setSection}
              onSaveValve={handleSaveValve}
              onQuickLog={(zone) => {
                setReadingDefaultZoneId(zone.id);
                setReadingModalOpen(true);
              }}
              onEditZone={(zone) => {
                setEditingZone(zone);
                setZoneModalOpen(true);
              }}
              onAddZone={() => {
                setEditingZone(null);
                setZoneModalOpen(true);
              }}
            />
          ) : section === 'zones' ? (
            <ZonesView
              zones={zones}
              onAddZone={() => {
                setEditingZone(null);
                setZoneModalOpen(true);
              }}
              onEditZone={(zone) => {
                setEditingZone(zone);
                setZoneModalOpen(true);
              }}
              onDeleteZone={handleDeleteZone}
              onSaveValve={handleSaveValve}
              onQuickLog={(zone) => {
                setReadingDefaultZoneId(zone.id);
                setReadingModalOpen(true);
              }}
            />
          ) : section === 'readings' ? (
            <ReadingsView
              zones={zones}
              readings={readings}
              onLogReading={() => {
                setReadingDefaultZoneId(zones[0]?.id || null);
                setReadingModalOpen(true);
              }}
              onDeleteReading={async (id) => {
                await deleteReading(id);
                showToast('Reading removed.');
              }}
            />
          ) : section === 'alerts' ? (
            <AlertsView
              zones={zones}
              alerts={alerts}
              showCreateModal={alertModalOpen}
              onCloseCreateModal={() => setAlertModalOpen(false)}
              onCreateAlert={handleCreateAlert}
              onUpdateStatus={handleUpdateAlertStatus}
              onDeleteAlert={async (id) => {
                await deleteAlert(id);
                showToast('Alert deleted.');
              }}
            />
          ) : (
            <MaintenanceView
              zones={zones}
              tasks={tasks}
              showCreateModal={taskModalOpen}
              onCloseCreateModal={() => setTaskModalOpen(false)}
              onCreateTask={handleCreateTask}
              onUpdateStatus={handleUpdateTaskStatus}
              onDeleteTask={async (id) => {
                await deleteMaintenanceTask(id);
                showToast('Maintenance task deleted.');
              }}
            />
          )}
        </main>
      </div>

      {/* Shared Modals */}
      <ZoneModal
        open={zoneModalOpen}
        editingZone={editingZone}
        zones={zones}
        onClose={() => setZoneModalOpen(false)}
        onSubmit={handleSaveZone}
      />
      <ReadingModal
        open={readingModalOpen}
        zones={zones}
        defaultZoneId={readingDefaultZoneId}
        onClose={() => setReadingModalOpen(false)}
        onSubmit={handleLogReading}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WaterWorkspace />
    </ErrorBoundary>
  );
}
