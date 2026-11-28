import React, { useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  CheckCircle2,
  Play,
  Plus,
  Square,
  XCircle,
  Zap,
} from 'lucide-react';
import { ApiError } from '../../api/client';
import { billingApi, sessionApi } from '../../api/voltgrid';
import { Badge, sessionStatusTone } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import {
  formatCurrency,
  formatDateTime,
  formatKw,
  formatKwh,
  getPeakMultiplierForUtilization,
} from '../../utils/format';
import type {
  BillingResponse,
  GridLoadSummaryResponse,
  SessionResponse,
  StationResponse,
} from '../../types/api';

interface MyChargingViewProps {
  sessions: SessionResponse[];
  stations: StationResponse[];
  gridLoad: GridLoadSummaryResponse | null;
  onRefresh: () => void;
  onOpenPlugIn: () => void;
  onGoToPayments: () => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export const MyChargingView: React.FC<MyChargingViewProps> = ({
  sessions,
  stations,
  gridLoad,
  onRefresh,
  onOpenPlugIn,
  onGoToPayments,
}) => {
  const { notify } = useToast();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [simulatingIds, setSimulatingIds] = useState<Record<number, boolean>>({});

  const stationMap = useMemo(() => {
    const m = new Map<number, StationResponse>();
    stations.forEach((s) => m.set(s.stationId, s));
    return m;
  }, [stations]);

  const activeSessions = useMemo(
    () => sessions.filter((s) => s.sessionStatus === 'ACTIVE'),
    [sessions]
  );

  const pastSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.sessionStatus !== 'ACTIVE')
        .sort((a, b) => b.sessionId - a.sessionId),
    [sessions]
  );

  const multiplier = getPeakMultiplierForUtilization(gridLoad?.utilizationPercent ?? 0);

  useEffect(() => {
    const activeIds = new Set(activeSessions.map((s) => s.sessionId));
    setSimulatingIds((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const k of Object.keys(next)) {
        if (!activeIds.has(Number(k))) {
          delete next[Number(k)];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [activeSessions]);

  useEffect(() => {
    const ids = Object.entries(simulatingIds)
      .filter(([, on]) => on)
      .map(([id]) => Number(id));
    if (ids.length === 0) return;

    const timer = window.setInterval(async () => {
      for (const id of ids) {
        try {
          await sessionApi.addEnergy(id, { energyAddedKwh: 2.5 });
        } catch {
          setSimulatingIds((prev) => ({ ...prev, [id]: false }));
        }
      }
      onRefresh();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [simulatingIds, onRefresh]);

  const addEnergy = async (sessionId: number, kwh: number) => {
    setBusyId(sessionId);
    try {
      const res = await sessionApi.addEnergy(sessionId, { energyAddedKwh: kwh });
      notify('success', `Added +${kwh} kWh`, `Total delivered: ${formatKwh(res.energyConsumed)}`);
      onRefresh();
    } catch (err) {
      notify('error', 'Failed to update energy', err instanceof ApiError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const pollInvoice = async (sessionId: number): Promise<BillingResponse | null> => {
    for (let i = 0; i < 6; i++) {
      try {
        return await billingApi.getBySessionId(sessionId);
      } catch {
        await sleep(350);
      }
    }
    return null;
  };

  const stopCharging = async (sessionId: number) => {
    setSimulatingIds((prev) => ({ ...prev, [sessionId]: false }));
    setBusyId(sessionId);
    try {
      await sessionApi.complete(sessionId);
      const invoice = await pollInvoice(sessionId);
      if (invoice) {
        notify(
          'success',
          'Charging stopped — Invoice ready',
          `Total ${formatCurrency(invoice.totalCost)} (${formatKwh(invoice.energyConsumed)})`
        );
      } else {
        notify('info', 'Charging stopped', 'Your invoice is being finalized.');
      }
      onRefresh();
      onGoToPayments();
    } catch (err) {
      notify('error', 'Could not stop session', err instanceof ApiError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const cancelCharging = async (sessionId: number) => {
    if (!window.confirm('Cancel this charging session?')) return;
    setSimulatingIds((prev) => ({ ...prev, [sessionId]: false }));
    setBusyId(sessionId);
    try {
      await sessionApi.cancel(sessionId);
      notify('info', `Session #${sessionId} cancelled`);
      onRefresh();
    } catch (err) {
      notify('error', 'Could not cancel session', err instanceof ApiError ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">My Charging</h1>
          <p className="text-xs text-slate-400">
            Start or stop charging and track real-time energy delivery
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPlugIn}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          New Plug-In
        </button>
      </div>

      {/* Live Charging Card(s) */}
      {activeSessions.length === 0 ? (
        <div className="flex h-52 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center">
          <BatteryCharging className="h-9 w-9 text-slate-600" />
          <p className="mt-3 text-base font-semibold text-slate-200">No Active Charging Session</p>
          <p className="mt-1 text-xs text-slate-400">
            Plug into an available station to see live power and kWh telemetry here.
          </p>
          <button
            type="button"
            onClick={onOpenPlugIn}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Zap className="h-4 w-4 fill-current" />
            Plug In Now
          </button>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {activeSessions.map((s) => {
            const st = stationMap.get(s.stationId);
            const est = s.energyConsumed * 0.32 * multiplier;
            const sim = Boolean(simulatingIds[s.sessionId]);
            const busy = busyId === s.sessionId;
            return (
              <div
                key={s.sessionId}
                className="rounded-3xl border border-cyan-500/30 bg-gradient-to-br from-slate-900 to-cyan-950/20 p-6 shadow-xl shadow-black/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge tone="cyan" dot>
                      CHARGING LIVE
                    </Badge>
                    <h2 className="mt-2 text-lg font-bold text-white">
                      {st ? st.location : `Station #${s.stationId}`}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Session #{s.sessionId} • {st?.connectorType ?? 'EV'} • Started{' '}
                      {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSimulatingIds((prev) => ({ ...prev, [s.sessionId]: !prev[s.sessionId] }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      sim
                        ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {sim ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                    {sim ? 'Pause Stream' : 'Simulate Charge'}
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                  <div>
                    <p className="text-[11px] text-slate-500">Power Draw</p>
                    <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                      {formatKw(s.powerAllocatedKw)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Energy Added</p>
                    <p className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                      {formatKwh(s.energyConsumed)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Est. Cost</p>
                    <p className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                      {formatCurrency(est)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {[5, 15, 25].map((kwh) => (
                      <button
                        key={kwh}
                        type="button"
                        disabled={busy}
                        onClick={() => addEnergy(s.sessionId, kwh)}
                        className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
                      >
                        +{kwh} kWh
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => cancelCharging(s.sessionId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/15 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => stopCharging(s.sessionId)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {busy ? 'Stopping...' : 'Stop & Pay'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clean Charging History */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="mb-4 text-sm font-semibold text-white">Past Charging Sessions</h2>
        {pastSessions.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No completed sessions yet.</p>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {pastSessions.map((s) => {
              const st = stationMap.get(s.stationId);
              return (
                <div
                  key={s.sessionId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white">
                        {st ? st.location : `Station #${s.stationId}`}
                      </span>
                      <Badge tone={sessionStatusTone(s.sessionStatus)}>{s.sessionStatus}</Badge>
                    </div>
                    <p className="mt-1 text-slate-400">
                      Session #{s.sessionId} • {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-semibold text-cyan-300">{formatKwh(s.energyConsumed)}</p>
                    <p className="text-slate-500">{formatKw(s.powerAllocatedKw)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
