import React, { useMemo } from 'react';
import {
  Activity,
  BatteryCharging,
  CheckCircle2,
  DollarSign,
  Gauge,
  Plus,
  Receipt,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { Badge, gridStabilityTone, paymentStatusTone, stationStatusTone } from '../components/Badge';
import { GridGauge } from '../components/GridGauge';
import { formatCurrency, formatDateTime, formatKw, formatKwh, getPeakMultiplierForUtilization } from '../utils/format';
import type {
  BillingResponse,
  GridLoadSummaryResponse,
  SessionResponse,
  StationResponse,
} from '../types/api';

interface DashboardPageProps {
  gridLoad: GridLoadSummaryResponse | null;
  stations: StationResponse[];
  sessions: SessionResponse[];
  billings: BillingResponse[];
  refreshing: boolean;
  onRefresh: () => void;
  onOpenPlugIn: (stationId?: number) => void;
  onNavigate: (tab: 'stations' | 'sessions' | 'billing') => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  gridLoad,
  stations,
  sessions,
  billings,
  refreshing,
  onRefresh,
  onOpenPlugIn,
  onNavigate,
}) => {
  const activeSessions = useMemo(
    () => sessions.filter((s) => s.sessionStatus === 'ACTIVE'),
    [sessions]
  );

  const pendingBillings = useMemo(
    () => billings.filter((b) => b.paymentStatus === 'PENDING'),
    [billings]
  );

  const totalRevenueOrSpend = useMemo(
    () => billings.reduce((acc, b) => acc + Number(b.totalCost || 0), 0),
    [billings]
  );

  const totalEnergy = useMemo(
    () => sessions.reduce((acc, s) => acc + Number(s.energyConsumed || 0), 0),
    [sessions]
  );

  const utilization = gridLoad?.utilizationPercent ?? 0;
  const multiplier = getPeakMultiplierForUtilization(utilization);

  return (
    <div className="space-y-6">
      {/* Header actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Grid Command Center</h2>
          <p className="text-xs text-slate-400">
            Real-time power distribution, active plug-in load, and dynamic tariff telemetry
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Sync Telemetry
          </button>
          <button
            type="button"
            onClick={() => onOpenPlugIn()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Plug-In Vehicle
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Active Grid Load</span>
            <span className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400">
              <Zap className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatKw(gridLoad?.totalActiveLoadKw)}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            of {formatKw(gridLoad?.totalCapacityKw)} online capacity
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Stations Ready</span>
            <span className="rounded-lg bg-cyan-500/10 p-2 text-cyan-400">
              <Gauge className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            {gridLoad?.availableStations ?? 0}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {gridLoad?.totalStations ?? stations.length}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {activeSessions.length} active charging session{activeSessions.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Energy Delivered</span>
            <span className="rounded-lg bg-violet-500/10 p-2 text-violet-400">
              <BatteryCharging className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatKwh(totalEnergy)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Across {sessions.length} total session{sessions.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Billing Volume</span>
            <span className="rounded-lg bg-amber-500/10 p-2 text-amber-400">
              <DollarSign className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatCurrency(totalRevenueOrSpend)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {pendingBillings.length} pending invoice{pendingBillings.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Middle Row: Grid Gauge + Station Load Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Grid Load Stability</h3>
              <p className="text-xs text-slate-400">Live utilization &amp; surge multiplier</p>
            </div>
            <Badge tone={gridStabilityTone(gridLoad?.gridStabilityStatus ?? 'STABLE')} dot>
              {gridLoad?.gridStabilityStatus ?? 'STABLE'}
            </Badge>
          </div>

          <GridGauge
            utilizationPercent={utilization}
            totalActiveLoadKw={gridLoad?.totalActiveLoadKw ?? 0}
            totalCapacityKw={gridLoad?.totalCapacityKw ?? 0}
            stabilityStatus={gridLoad?.gridStabilityStatus ?? 'STABLE'}
          />

          <div className="mt-5 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Base Tariff</span>
              <span className="font-mono text-slate-200">$0.32 / kWh</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Current Multiplier</span>
              <span className="font-mono font-semibold text-emerald-400">{multiplier.toFixed(2)}x</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Effective Rate</span>
              <span className="font-mono font-semibold text-white">
                ${(0.32 * multiplier).toFixed(3)} / kWh
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Station Load Balancing</h3>
              <p className="text-xs text-slate-400">
                Power allocation across registered charging hubs
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stations')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Manage Stations →
            </button>
          </div>

          {stations.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-center">
              <Activity className="h-7 w-7 text-slate-600" />
              <p className="mt-2 text-sm text-slate-400">No charging stations registered yet</p>
              <button
                type="button"
                onClick={() => onNavigate('stations')}
                className="mt-2 text-xs font-medium text-emerald-400 hover:underline"
              >
                Go to Stations to create one
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {stations.slice(0, 6).map((st) => {
                const pct =
                  st.powerCapacity > 0
                    ? Math.min(100, Math.round((st.activeLoad / st.powerCapacity) * 100))
                    : 0;
                const barColor =
                  pct >= 85 ? 'bg-rose-500' : pct >= 65 ? 'bg-amber-500' : 'bg-emerald-500';
                const canPlugIn =
                  st.status === 'AVAILABLE' ||
                  (st.status === 'CHARGING' && st.availablePower > 0);
                return (
                  <div
                    key={st.stationId}
                    className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs text-slate-500">#{st.stationId}</span>
                        <span className="text-sm font-medium text-slate-100">{st.location}</span>
                        <Badge tone="slate">{st.connectorType}</Badge>
                        <Badge tone={stationStatusTone(st.status)} dot>
                          {st.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-slate-300 tabular-nums">
                          {st.activeLoad.toFixed(1)} / {st.powerCapacity.toFixed(1)} kW ({pct}%)
                        </span>
                        {canPlugIn && (
                          <button
                            type="button"
                            onClick={() => onOpenPlugIn(st.stationId)}
                            className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
                          >
                            Plug In
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Active Sessions & Recent Invoices */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Active Charging Sessions</h3>
            <button
              type="button"
              onClick={() => onNavigate('sessions')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Open Session Console →
            </button>
          </div>
          {activeSessions.length === 0 ? (
            <div className="flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-400">
              <CheckCircle2 className="mb-1.5 h-6 w-6 text-slate-600" />
              No active charging sessions right now
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeSessions.slice(0, 4).map((s) => (
                <div
                  key={s.sessionId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-100">
                      Session #{s.sessionId}{' '}
                      <span className="text-xs text-slate-400">• Station #{s.stationId}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                      Allocated {formatKw(s.powerAllocatedKw)} • Started {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                      {formatKwh(s.energyConsumed)}
                    </p>
                    <p className="text-[11px] text-slate-500">User #{s.userId}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Recent Invoices</h3>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              View All Billings →
            </button>
          </div>
          {billings.length === 0 ? (
            <div className="flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-400">
              <Receipt className="mb-1.5 h-6 w-6 text-slate-600" />
              No billing records generated yet
            </div>
          ) : (
            <div className="space-y-2.5">
              {billings.slice(0, 4).map((b) => (
                <div
                  key={b.billingId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-100">
                        Invoice #{b.billingId}
                      </span>
                      <Badge tone={paymentStatusTone(b.paymentStatus)}>{b.paymentStatus}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                      Session #{b.sessionId} • {formatKwh(b.energyConsumed)} ({b.peakMultiplier}x)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold text-white tabular-nums">
                      {formatCurrency(b.totalCost)}
                    </p>
                    <p className="text-[11px] text-slate-500">{formatDateTime(b.timestamp)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
