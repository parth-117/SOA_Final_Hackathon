import React, { useMemo } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  CreditCard,
  MapPin,
  Receipt,
  Zap,
} from 'lucide-react';
import { Badge, paymentStatusTone, stationStatusTone } from '../../components/Badge';
import { formatCurrency, formatDateTime, formatKw, formatKwh } from '../../utils/format';
import type {
  BillingResponse,
  SessionResponse,
  StationResponse,
  UserResponse,
} from '../../types/api';

interface CustomerHomeProps {
  user: UserResponse;
  stations: StationResponse[];
  sessions: SessionResponse[];
  billings: BillingResponse[];
  onOpenPlugIn: (stationId?: number) => void;
  onNavigate: (tab: string) => void;
}

export const CustomerHome: React.FC<CustomerHomeProps> = ({
  user,
  stations,
  sessions,
  billings,
  onOpenPlugIn,
  onNavigate,
}) => {
  const activeSession = useMemo(
    () => sessions.find((s) => s.sessionStatus === 'ACTIVE') ?? null,
    [sessions]
  );

  const stationMap = useMemo(() => {
    const m = new Map<number, StationResponse>();
    stations.forEach((s) => m.set(s.stationId, s));
    return m;
  }, [stations]);

  const availableStations = useMemo(
    () =>
      stations.filter(
        (s) => s.status === 'AVAILABLE' || (s.status === 'CHARGING' && s.availablePower > 0)
      ),
    [stations]
  );

  const totalKwh = useMemo(
    () => sessions.reduce((acc, s) => acc + Number(s.energyConsumed || 0), 0),
    [sessions]
  );

  const pendingBills = useMemo(
    () => billings.filter((b) => b.paymentStatus === 'PENDING'),
    [billings]
  );
  const pendingAmount = pendingBills.reduce((acc, b) => acc + Number(b.totalCost || 0), 0);

  return (
    <div className="space-y-8">
      {/* Greeting + Hero Action */}
      <div className="rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
              <Zap className="h-3.5 w-3.5" />
              EV Driver Portal
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome back, {user.name.split(' ')[0]}
            </h1>
            <p className="max-w-xl text-sm text-slate-400">
              {activeSession
                ? `Your vehicle is currently charging at Station #${activeSession.stationId}. Monitor live energy delivery or stop your session anytime.`
                : `${availableStations.length} charging hub${
                    availableStations.length === 1 ? '' : 's'
                  } ready nearby. Pick a station and start charging in seconds.`}
            </p>
          </div>

          {activeSession ? (
            <button
              type="button"
              onClick={() => onNavigate('charging')}
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400"
            >
              <BatteryCharging className="h-4 w-4" />
              Manage Active Session
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenPlugIn()}
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <Zap className="h-4 w-4 fill-current" />
              Start Charging
            </button>
          )}
        </div>
      </div>

      {/* 3 Focused Personal Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-xs font-medium text-slate-400">Active Session</p>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {activeSession ? formatKwh(activeSession.energyConsumed) : 'Idle'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {activeSession
              ? `Drawing ${formatKw(activeSession.powerAllocatedKw)} • Station #${activeSession.stationId}`
              : 'No vehicle plugged in'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-xs font-medium text-slate-400">Total Energy Charged</p>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">{formatKwh(totalKwh)}</p>
          <p className="mt-1 text-xs text-slate-400">
            Across {sessions.length} charging trip{sessions.length === 1 ? '' : 's'}
          </p>
        </div>

        <div
          onClick={() => onNavigate('payments')}
          className="cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-slate-700"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400">Balance Due</p>
            {pendingBills.length > 0 && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                {pendingBills.length} unpaid
              </span>
            )}
          </div>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              pendingAmount > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {formatCurrency(pendingAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {pendingAmount > 0 ? 'Click to settle pending invoices →' : 'All invoices settled'}
          </p>
        </div>
      </div>

      {/* Two Calm Sections: Nearby Ready Chargers + Recent Receipts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Ready Chargers</h2>
              <p className="text-xs text-slate-400">Stations open for immediate plug-in</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stations')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Browse All →
            </button>
          </div>

          {availableStations.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
              <MapPin className="mb-2 h-6 w-6 text-slate-600" />
              No stations available right now. Check back shortly.
            </div>
          ) : (
            <div className="space-y-3">
              {availableStations.slice(0, 3).map((st) => (
                <div
                  key={st.stationId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-white">{st.location}</span>
                      <Badge tone={stationStatusTone(st.status)}>{st.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {st.connectorType} • Up to {formatKw(st.availablePower)} available
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPlugIn(st.stationId)}
                    className="shrink-0 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                  >
                    Charge Here
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Recent Receipts</h2>
              <p className="text-xs text-slate-400">Your latest charging bills</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              View History →
            </button>
          </div>

          {billings.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
              <Receipt className="mb-2 h-6 w-6 text-slate-600" />
              No charging receipts yet.
            </div>
          ) : (
            <div className="space-y-3">
              {billings.slice(0, 3).map((b) => {
                const st = b.stationId ? stationMap.get(b.stationId) : undefined;
                return (
                  <div
                    key={b.billingId}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-white">
                          {st ? st.location : `Session #${b.sessionId}`}
                        </span>
                        <Badge tone={paymentStatusTone(b.paymentStatus)}>{b.paymentStatus}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {formatKwh(b.energyConsumed)} • {formatDateTime(b.timestamp)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-white tabular-nums">
                        {formatCurrency(b.totalCost)}
                      </span>
                      {b.paymentStatus === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('payments')}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Pay
                        </button>
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
