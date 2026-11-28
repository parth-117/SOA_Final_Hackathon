import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Radio,
  Receipt,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { billingApi, gatewayApi, sessionApi, stationApi } from './api/voltgrid';
import { Badge, gridStabilityTone, roleTone } from './components/Badge';
import { PlugInModal } from './components/PlugInModal';
import { ToastProvider, useToast } from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { BillingPage } from './pages/BillingPage';
import { DashboardPage } from './pages/DashboardPage';
import { SessionsPage } from './pages/SessionsPage';
import { StationsPage } from './pages/StationsPage';
import { UsersPage } from './pages/UsersPage';
import type {
  BillingResponse,
  GridLoadSummaryResponse,
  SessionResponse,
  StationResponse,
} from './types/api';

type NavTab = 'dashboard' | 'stations' | 'sessions' | 'billing' | 'users';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Grid Command', icon: LayoutDashboard },
  { id: 'stations', label: 'Charging Stations', icon: MapPin },
  { id: 'sessions', label: 'Active Sessions', icon: BatteryCharging },
  { id: 'billing', label: 'Dynamic Billing', icon: Receipt },
  { id: 'users', label: 'Account & Users', icon: Users },
];

const VoltGridShell: React.FC = () => {
  const { user, isLoading, isStaff, logout } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [gatewayUp, setGatewayUp] = useState<boolean | null>(null);
  const [gridLoad, setGridLoad] = useState<GridLoadSummaryResponse | null>(null);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [billings, setBillings] = useState<BillingResponse[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [autoPoll, setAutoPoll] = useState(true);

  const [plugInModalOpen, setPlugInModalOpen] = useState(false);
  const [plugInStationId, setPlugInStationId] = useState<number | null>(null);

  const refreshData = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const [healthRes, gridRes, stationsRes, sessionsRes, billingsRes] = await Promise.allSettled([
        gatewayApi.health(),
        stationApi.getGridLoad(),
        stationApi.getAll(),
        sessionApi.getAll(),
        isStaff ? billingApi.getAll() : billingApi.getByUserId(user.userId),
      ]);

      setGatewayUp(healthRes.status === 'fulfilled' && healthRes.value?.status === 'UP');
      if (gridRes.status === 'fulfilled') setGridLoad(gridRes.value);
      if (stationsRes.status === 'fulfilled') setStations(stationsRes.value);
      if (sessionsRes.status === 'fulfilled') setSessions(sessionsRes.value);
      if (billingsRes.status === 'fulfilled') setBillings(billingsRes.value);
    } catch {
      notify('error', 'Telemetry sync error', 'Could not reach API Gateway');
    } finally {
      setRefreshing(false);
    }
  }, [user, isStaff, notify]);

  useEffect(() => {
    if (!user) return;
    void refreshData();
  }, [user, refreshData]);

  useEffect(() => {
    if (!user || !autoPoll) return;
    const id = window.setInterval(() => {
      void refreshData();
    }, 10000);
    return () => window.clearInterval(id);
  }, [user, autoPoll, refreshData]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3 text-sm">
          <Zap className="h-5 w-5 animate-pulse text-emerald-400" />
          Verifying JWT session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const openPlugIn = (stationId?: number) => {
    setPlugInStationId(stationId ?? null);
    setPlugInModalOpen(true);
  };

  const activeSessionCount = sessions.filter((s) => s.sessionStatus === 'ACTIVE').length;
  const pendingBillingCount = billings.filter((b) => b.paymentStatus === 'PENDING').length;

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/90 bg-slate-900/70 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800/90 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Zap className="h-5 w-5 fill-current" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">VoltGrid</p>
            <p className="text-[11px] text-slate-400">EV Grid Platform</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.id === 'sessions' && activeSessionCount > 0 && (
                  <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                    {activeSessionCount}
                  </span>
                )}
                {item.id === 'billing' && pendingBillingCount > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                    {pendingBillingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-slate-800/90 p-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">API Gateway</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  gatewayUp === true
                    ? 'text-emerald-400'
                    : gatewayUp === false
                    ? 'text-rose-400'
                    : 'text-slate-400'
                }`}
              >
                <Radio className="h-3 w-3" />
                {gatewayUp === true ? 'ONLINE' : gatewayUp === false ? 'OFFLINE' : 'CHECKING'}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-slate-400">Auto-Sync (10s)</span>
              <button
                type="button"
                onClick={() => setAutoPoll((v) => !v)}
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${
                  autoPoll ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {autoPoll ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <div className="mt-1 flex items-center gap-1.5">
                <Badge tone={roleTone(user.role)}>{user.role}</Badge>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800/90 bg-slate-950/85 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-slate-800 p-2 text-slate-300 lg:hidden"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <Zap className="h-4 w-4 text-emerald-400" />
              <span className="text-sm font-bold text-white">VoltGrid</span>
            </div>
            <div className="hidden items-center gap-2.5 sm:flex">
              <Activity className="h-4 w-4 text-emerald-400" />
              <span className="text-xs text-slate-400">Grid Utilization:</span>
              <span className="font-mono text-xs font-semibold text-white tabular-nums">
                {(gridLoad?.utilizationPercent ?? 0).toFixed(1)}%
              </span>
              <Badge tone={gridStabilityTone(gridLoad?.gridStabilityStatus ?? 'STABLE')} dot>
                {gridLoad?.gridStabilityStatus ?? 'STABLE'}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="http://localhost:8761"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-700 hover:text-white sm:inline-flex"
            >
              Eureka Registry :8761 ↗
            </a>
            <div className="flex items-center gap-2 lg:hidden">
              <Badge tone={roleTone(user.role)}>{user.role}</Badge>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-slate-800 bg-slate-900 px-4 py-3 lg:hidden">
            <div className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium ${
                      active ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {tab === 'dashboard' && (
            <DashboardPage
              gridLoad={gridLoad}
              stations={stations}
              sessions={sessions}
              billings={billings}
              refreshing={refreshing}
              onRefresh={() => void refreshData()}
              onOpenPlugIn={openPlugIn}
              onNavigate={(t) => setTab(t)}
            />
          )}
          {tab === 'stations' && (
            <StationsPage
              stations={stations}
              onRefresh={() => void refreshData()}
              onOpenPlugIn={(id) => openPlugIn(id)}
            />
          )}
          {tab === 'sessions' && (
            <SessionsPage
              sessions={sessions}
              stations={stations}
              gridLoad={gridLoad}
              onRefresh={() => void refreshData()}
              onOpenPlugIn={() => openPlugIn()}
            />
          )}
          {tab === 'billing' && (
            <BillingPage billings={billings} onRefresh={() => void refreshData()} />
          )}
          {tab === 'users' && <UsersPage />}
        </main>
      </div>

      <PlugInModal
        open={plugInModalOpen}
        onClose={() => setPlugInModalOpen(false)}
        stations={stations}
        initialStationId={plugInStationId}
        onSuccess={() => {
          void refreshData();
          setTab('sessions');
        }}
      />
    </div>
  );
};

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <VoltGridShell />
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
