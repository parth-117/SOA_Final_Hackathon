import React, { useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  CheckCircle2,
  Edit3,
  Play,
  Plus,
  Square,
  Trash2,
  XCircle,
  Zap,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { billingApi, sessionApi } from '../api/voltgrid';
import { Badge, sessionStatusTone } from '../components/Badge';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  formatDateTime,
  formatKw,
  formatKwh,
  getPeakMultiplierForUtilization,
} from '../utils/format';
import type {
  BillingResponse,
  GridLoadSummaryResponse,
  SessionResponse,
  SessionStatus,
  StationResponse,
} from '../types/api';

interface SessionsPageProps {
  sessions: SessionResponse[];
  stations: StationResponse[];
  gridLoad: GridLoadSummaryResponse | null;
  onRefresh: () => void;
  onOpenPlugIn: () => void;
}

const SESSION_STATUSES: SessionStatus[] = ['ACTIVE', 'COMPLETED', 'CANCELLED'];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export const SessionsPage: React.FC<SessionsPageProps> = ({
  sessions,
  stations,
  gridLoad,
  onRefresh,
  onOpenPlugIn,
}) => {
  const { isStaff } = useAuth();
  const { notify } = useToast();

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [customEnergyBySession, setCustomEnergyBySession] = useState<Record<number, string>>({});
  const [busySessionId, setBusySessionId] = useState<number | null>(null);
  const [simulatingIds, setSimulatingIds] = useState<Record<number, boolean>>({});

  // Staff edit session modal
  const [editingSession, setEditingSession] = useState<SessionResponse | null>(null);
  const [editEnergy, setEditEnergy] = useState('');
  const [editStatus, setEditStatus] = useState<SessionStatus>('COMPLETED');
  const [savingEdit, setSavingEdit] = useState(false);

  const stationMap = useMemo(() => {
    const map = new Map<number, StationResponse>();
    stations.forEach((s) => map.set(s.stationId, s));
    return map;
  }, [stations]);

  const activeSessions = useMemo(
    () => sessions.filter((s) => s.sessionStatus === 'ACTIVE'),
    [sessions]
  );

  const filteredSessions = useMemo(() => {
    const sorted = [...sessions].sort((a, b) => b.sessionId - a.sessionId);
    if (statusFilter === 'ALL') return sorted;
    return sorted.filter((s) => s.sessionStatus === statusFilter);
  }, [sessions, statusFilter]);

  const currentMultiplier = getPeakMultiplierForUtilization(gridLoad?.utilizationPercent ?? 0);

  // Clean up simulation intervals if session leaves ACTIVE state
  useEffect(() => {
    const activeIds = new Set(activeSessions.map((s) => s.sessionId));
    setSimulatingIds((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const idStr of Object.keys(next)) {
        const id = Number(idStr);
        if (!activeIds.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [activeSessions]);

  // Run auto-simulation ticks every 3s for toggled sessions
  useEffect(() => {
    const activeSimIds = Object.entries(simulatingIds)
      .filter(([, enabled]) => enabled)
      .map(([id]) => Number(id));
    if (activeSimIds.length === 0) return;

    const timer = window.setInterval(async () => {
      for (const id of activeSimIds) {
        try {
          await sessionApi.addEnergy(id, { energyAddedKwh: 2.5 });
        } catch {
          // Stop simulating on error (e.g. session completed)
          setSimulatingIds((prev) => ({ ...prev, [id]: false }));
        }
      }
      onRefresh();
    }, 3000);

    return () => window.clearInterval(timer);
  }, [simulatingIds, onRefresh]);

  const handleAddEnergy = async (sessionId: number, kwh: number) => {
    if (!Number.isFinite(kwh) || kwh <= 0) {
      notify('error', 'Invalid energy value', 'Energy added (kWh) must be greater than 0.');
      return;
    }
    setBusySessionId(sessionId);
    try {
      const updated = await sessionApi.addEnergy(sessionId, { energyAddedKwh: kwh });
      notify(
        'success',
        `Session #${sessionId} updated`,
        `Total energy consumed: ${formatKwh(updated.energyConsumed)}`
      );
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Energy update failed',
        err instanceof ApiError ? err.message : 'Unable to update energy'
      );
    } finally {
      setBusySessionId(null);
    }
  };

  const pollBillingForSession = async (sessionId: number): Promise<BillingResponse | null> => {
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        return await billingApi.getBySessionId(sessionId);
      } catch {
        await sleep(350);
      }
    }
    return null;
  };

  const handleCompleteSession = async (sessionId: number) => {
    setSimulatingIds((prev) => ({ ...prev, [sessionId]: false }));
    setBusySessionId(sessionId);
    try {
      const completed = await sessionApi.complete(sessionId);
      notify(
        'info',
        `Session #${sessionId} plugged out`,
        `Delivered ${formatKwh(completed.energyConsumed)}. Generating invoice...`
      );
      const invoice = await pollBillingForSession(sessionId);
      if (invoice) {
        notify(
          'success',
          `Invoice #${invoice.billingId} ready`,
          `Total ${formatCurrency(invoice.totalCost)} (${invoice.peakMultiplier}x peak multiplier)`
        );
      }
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Plug-out failed',
        err instanceof ApiError ? err.message : 'Unable to complete session'
      );
    } finally {
      setBusySessionId(null);
    }
  };

  const handleCancelSession = async (sessionId: number) => {
    if (!window.confirm(`Cancel active Session #${sessionId} and release station load?`)) return;
    setSimulatingIds((prev) => ({ ...prev, [sessionId]: false }));
    setBusySessionId(sessionId);
    try {
      await sessionApi.cancel(sessionId);
      notify('info', `Session #${sessionId} cancelled`, 'Station power load released');
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Cancel failed',
        err instanceof ApiError ? err.message : 'Unable to cancel session'
      );
    } finally {
      setBusySessionId(null);
    }
  };

  const openEditModal = (s: SessionResponse) => {
    setEditingSession(s);
    setEditEnergy(String(s.energyConsumed));
    setEditStatus(s.sessionStatus);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;
    setSavingEdit(true);
    try {
      await sessionApi.update(editingSession.sessionId, {
        energyConsumed: Number(editEnergy),
        sessionStatus: editStatus,
      });
      notify('success', `Session #${editingSession.sessionId} updated`);
      setEditingSession(null);
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Update failed',
        err instanceof ApiError ? err.message : 'Unable to update session'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteSession = async (s: SessionResponse) => {
    if (!window.confirm(`Delete session #${s.sessionId}?`)) return;
    try {
      await sessionApi.remove(s.sessionId);
      notify('success', `Session #${s.sessionId} deleted`);
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete session'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">
            Charging Sessions &amp; Telemetry
          </h2>
          <p className="text-xs text-slate-400">
            Manage live plug-in sessions, stream energy updates, and trigger async billing on plug-out
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPlugIn}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          New Plug-In Session
        </button>
      </div>

      {/* Active Sessions Console */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            Active Charging Sessions ({activeSessions.length})
          </h3>
          <span className="text-xs text-slate-400">
            Current Grid Tariff: <strong className="text-emerald-400">{currentMultiplier.toFixed(2)}x</strong>
          </span>
        </div>

        {activeSessions.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 text-center">
            <BatteryCharging className="h-7 w-7 text-slate-600" />
            <p className="mt-2 text-sm text-slate-300">No vehicles currently plugged in</p>
            <button
              type="button"
              onClick={onOpenPlugIn}
              className="mt-2 text-xs font-medium text-emerald-400 hover:underline"
            >
              Start a new plug-in session
            </button>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {activeSessions.map((s) => {
              const st = stationMap.get(s.stationId);
              const estCost = s.energyConsumed * 0.32 * currentMultiplier;
              const isBusy = busySessionId === s.sessionId;
              const isSimulating = Boolean(simulatingIds[s.sessionId]);
              const customVal = customEnergyBySession[s.sessionId] ?? '10';

              return (
                <div
                  key={s.sessionId}
                  className="rounded-2xl border border-cyan-500/30 bg-slate-900/90 p-5 shadow-lg shadow-cyan-950/20"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-white">
                          Session #{s.sessionId}
                        </span>
                        <Badge tone="cyan" dot>
                          ACTIVE
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        Station #{s.stationId}
                        {st ? ` • ${st.location} (${st.connectorType})` : ''} • User #{s.userId}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setSimulatingIds((prev) => ({
                          ...prev,
                          [s.sessionId]: !prev[s.sessionId],
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        isSimulating
                          ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {isSimulating ? (
                        <>
                          <Square className="h-3 w-3 fill-current" />
                          Stop Auto-Charge
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3 fill-current" />
                          Auto-Simulate (+2.5 kWh/3s)
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
                    <div>
                      <p className="text-slate-500">Allocated Load</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                        {formatKw(s.powerAllocatedKw)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Energy Consumed</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                        {formatKwh(s.energyConsumed)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Est. Bill</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                        {formatCurrency(estCost)}
                      </p>
                    </div>
                  </div>

                  {/* Energy injection controls */}
                  <div className="mt-4 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-400">Add Energy:</span>
                      {[5, 15, 25].map((kwh) => (
                        <button
                          key={kwh}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAddEnergy(s.sessionId, kwh)}
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
                        >
                          +{kwh} kWh
                        </button>
                      ))}
                      <div className="ml-auto flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0.1"
                          step="0.5"
                          value={customVal}
                          onChange={(e) =>
                            setCustomEnergyBySession((prev) => ({
                              ...prev,
                              [s.sessionId]: e.target.value,
                            }))
                          }
                          className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAddEnergy(s.sessionId, Number(customVal))}
                          className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-xs font-medium text-cyan-300 transition hover:bg-cyan-500/30 disabled:opacity-50"
                        >
                          <Zap className="h-3 w-3" />
                          Apply
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                      <span className="text-[11px] text-slate-500">
                        Started {formatDateTime(s.createdAt)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCancelSession(s.sessionId)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/15 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCompleteSession(s.sessionId)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isBusy ? 'Processing...' : 'Plug Out & Bill'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Session History Table */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Session History</h3>
          <div className="flex items-center gap-1.5">
            {(['ALL', ...SESSION_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === st
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4">Session</th>
                <th className="py-2.5 pr-4">Station</th>
                <th className="py-2.5 pr-4">User</th>
                <th className="py-2.5 pr-4">Power</th>
                <th className="py-2.5 pr-4">Energy</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Created</th>
                <th className="py-2.5 pr-4">Completed</th>
                {isStaff && <th className="py-2.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSessions.length === 0 ? (
                <tr>
                  <td
                    colSpan={isStaff ? 9 : 8}
                    className="py-8 text-center text-slate-500"
                  >
                    No sessions match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((s) => {
                  const st = stationMap.get(s.stationId);
                  return (
                    <tr key={s.sessionId} className="hover:bg-slate-800/30">
                      <td className="py-3 pr-4 font-mono font-semibold text-white">
                        #{s.sessionId}
                      </td>
                      <td className="py-3 pr-4 text-slate-300">
                        #{s.stationId} {st ? `(${st.location})` : ''}
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-400">#{s.userId}</td>
                      <td className="py-3 pr-4 font-mono text-slate-300 tabular-nums">
                        {formatKw(s.powerAllocatedKw)}
                      </td>
                      <td className="py-3 pr-4 font-mono font-semibold text-cyan-300 tabular-nums">
                        {formatKwh(s.energyConsumed)}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={sessionStatusTone(s.sessionStatus)} dot>
                          {s.sessionStatus}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-slate-400">{formatDateTime(s.createdAt)}</td>
                      <td className="py-3 pr-4 text-slate-400">{formatDateTime(s.completedAt)}</td>
                      {isStaff && (
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              className="rounded-lg border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
                              title="Edit session"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={s.sessionStatus === 'ACTIVE'}
                              onClick={() => handleDeleteSession(s)}
                              className="rounded-lg border border-rose-500/30 p-1 text-rose-400 hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                              title="Delete non-active session"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit Session Modal (Staff) */}
      <Modal
        open={Boolean(editingSession)}
        onClose={() => setEditingSession(null)}
        title={`Edit Session #${editingSession?.sessionId ?? ''}`}
        subtitle="Admin/Operator override for session state or energy consumed"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Energy Consumed (kWh)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={editEnergy}
              onChange={(e) => setEditEnergy(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Session Status
            </label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as SessionStatus)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {SESSION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingSession(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
