import React, { useMemo, useState } from 'react';
import {
  BatteryCharging,
  Edit3,
  History,
  MapPin,
  Plus,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { sessionApi, stationApi } from '../api/voltgrid';
import { Badge, sessionStatusTone, stationStatusTone } from '../components/Badge';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatKw, formatKwh } from '../utils/format';
import type {
  ConnectorType,
  SessionResponse,
  StationRequest,
  StationResponse,
  StationStatus,
} from '../types/api';

interface StationsPageProps {
  stations: StationResponse[];
  onRefresh: () => void;
  onOpenPlugIn: (stationId: number) => void;
}

const CONNECTOR_TYPES: ConnectorType[] = ['CCS2', 'CHADEMO', 'TYPE2', 'NACS'];
const STATION_STATUSES: StationStatus[] = ['AVAILABLE', 'CHARGING', 'MAINTENANCE', 'OFFLINE'];

export const StationsPage: React.FC<StationsPageProps> = ({
  stations,
  onRefresh,
  onOpenPlugIn,
}) => {
  const { isStaff } = useAuth();
  const { notify } = useToast();

  const [searchLocation, setSearchLocation] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterConnector, setFilterConnector] = useState<string>('ALL');
  const [availableOnly, setAvailableOnly] = useState(false);

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingStation, setEditingStation] = useState<StationResponse | null>(null);
  const [location, setLocation] = useState('');
  const [powerCapacity, setPowerCapacity] = useState('150');
  const [connectorType, setConnectorType] = useState<ConnectorType>('CCS2');
  const [status, setStatus] = useState<StationStatus>('AVAILABLE');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Station sessions history drawer/modal (staff)
  const [historyStation, setHistoryStation] = useState<StationResponse | null>(null);
  const [stationSessions, setStationSessions] = useState<SessionResponse[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const filtered = useMemo(() => {
    return stations.filter((s) => {
      if (availableOnly) {
        const ready =
          s.status === 'AVAILABLE' || (s.status === 'CHARGING' && s.availablePower > 0);
        if (!ready) return false;
      }
      if (filterStatus !== 'ALL' && s.status !== filterStatus) return false;
      if (filterConnector !== 'ALL' && s.connectorType !== filterConnector) return false;
      if (
        searchLocation.trim() &&
        !s.location.toLowerCase().includes(searchLocation.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [stations, availableOnly, filterStatus, filterConnector, searchLocation]);

  const openCreateModal = () => {
    setEditingStation(null);
    setLocation('');
    setPowerCapacity('150');
    setConnectorType('CCS2');
    setStatus('AVAILABLE');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (st: StationResponse) => {
    setEditingStation(st);
    setLocation(st.location);
    setPowerCapacity(String(st.powerCapacity));
    setConnectorType(st.connectorType);
    setStatus(st.status);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveStation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload: StationRequest = {
        location: location.trim(),
        powerCapacity: Number(powerCapacity),
        connectorType,
        status,
      };
      if (editingStation) {
        await stationApi.update(editingStation.stationId, payload);
        notify('success', `Station #${editingStation.stationId} updated`);
      } else {
        const created = await stationApi.create(payload);
        notify('success', `Station #${created.stationId} created`, created.location);
      }
      setFormOpen(false);
      onRefresh();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save station');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (stationId: number, nextStatus: StationStatus) => {
    try {
      await stationApi.updateStatus(stationId, nextStatus);
      notify('success', `Station #${stationId} status updated to ${nextStatus}`);
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Status update failed',
        err instanceof ApiError ? err.message : 'Unable to update status'
      );
    }
  };

  const handleDeleteStation = async (st: StationResponse) => {
    if (!window.confirm(`Delete station #${st.stationId} (${st.location})?`)) return;
    try {
      await stationApi.remove(st.stationId);
      notify('success', `Station #${st.stationId} deleted`);
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Cannot delete station',
        err instanceof ApiError ? err.message : 'Station deletion failed'
      );
    }
  };

  const openStationHistory = async (st: StationResponse) => {
    setHistoryStation(st);
    setLoadingHistory(true);
    try {
      const data = await sessionApi.getByStationId(st.stationId);
      setStationSessions(data);
    } catch (err) {
      notify(
        'error',
        'Failed to load station sessions',
        err instanceof ApiError ? err.message : undefined
      );
      setStationSessions([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Charging Stations</h2>
          <p className="text-xs text-slate-400">
            Browse station capacity, connector availability, and dispatch charging sessions
          </p>
        </div>
        {isStaff && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Add Charging Station
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={searchLocation}
            onChange={(e) => setSearchLocation(e.target.value)}
            placeholder="Search by location..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          {STATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={filterConnector}
          onChange={(e) => setFilterConnector(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
        >
          <option value="ALL">All Connectors</option>
          {CONNECTOR_TYPES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-0"
          />
          Available Power Only
        </label>
      </div>

      {/* Station Cards */}
      {filtered.length === 0 ? (
        <div className="flex h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 text-center">
          <Zap className="h-8 w-8 text-slate-600" />
          <p className="mt-2 text-sm font-medium text-slate-300">No matching stations found</p>
          <p className="mt-1 text-xs text-slate-500">
            Adjust filters or add a new charging station hub.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((st) => {
            const pct =
              st.powerCapacity > 0
                ? Math.min(100, Math.round((st.activeLoad / st.powerCapacity) * 100))
                : 0;
            const barColor =
              pct >= 85 ? 'bg-rose-500' : pct >= 65 ? 'bg-amber-500' : 'bg-emerald-500';
            const canPlugIn =
              st.status === 'AVAILABLE' || (st.status === 'CHARGING' && st.availablePower > 0);

            return (
              <div
                key={st.stationId}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 transition hover:border-slate-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-500">#{st.stationId}</span>
                        <Badge tone="slate">{st.connectorType}</Badge>
                      </div>
                      <h3 className="mt-1.5 flex items-center gap-1.5 truncate text-base font-semibold text-white">
                        <MapPin className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span className="truncate">{st.location}</span>
                      </h3>
                    </div>
                    <Badge tone={stationStatusTone(st.status)} dot>
                      {st.status}
                    </Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs">
                    <div>
                      <p className="text-slate-500">Capacity</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
                        {formatKw(st.powerCapacity)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Active</p>
                      <p className="mt-0.5 font-mono font-semibold text-cyan-300 tabular-nums">
                        {formatKw(st.activeLoad)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Free</p>
                      <p className="mt-0.5 font-mono font-semibold text-emerald-400 tabular-nums">
                        {formatKw(st.availablePower)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Load Utilization ({pct}%)</span>
                      <span>{st.activeSessions} active session(s)</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3.5">
                  <button
                    type="button"
                    disabled={!canPlugIn}
                    onClick={() => onOpenPlugIn(st.stationId)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    <BatteryCharging className="h-3.5 w-3.5" />
                    Plug In
                  </button>

                  {isStaff && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={st.status}
                        onChange={(e) =>
                          handleStatusChange(st.stationId, e.target.value as StationStatus)
                        }
                        aria-label="Station status"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200 focus:border-emerald-500 focus:outline-none"
                      >
                        {STATION_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => openStationHistory(st)}
                        title="Station sessions"
                        className="rounded-lg border border-slate-700 p-1.5 text-slate-300 transition hover:bg-slate-800"
                      >
                        <History className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(st)}
                        title="Edit station"
                        className="rounded-lg border border-slate-700 p-1.5 text-slate-300 transition hover:bg-slate-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteStation(st)}
                        title="Delete station"
                        className="rounded-lg border border-rose-500/30 p-1.5 text-rose-400 transition hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Station Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingStation ? `Edit Station #${editingStation.stationId}` : 'Add Charging Station'}
        subtitle="Persists directly to Station Service PostgreSQL database"
      >
        <form onSubmit={handleSaveStation} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Location</label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Bengaluru Electronic City Hub - Bay 01"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Power Capacity (kW)
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.5"
                value={powerCapacity}
                onChange={(e) => setPowerCapacity(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Connector Type
              </label>
              <select
                value={connectorType}
                onChange={(e) => setConnectorType(e.target.value as ConnectorType)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {CONNECTOR_TYPES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Initial Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StationStatus)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {STATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingStation ? 'Save Changes' : 'Create Station'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Station Session History Modal */}
      <Modal
        open={Boolean(historyStation)}
        onClose={() => setHistoryStation(null)}
        title={`Station #${historyStation?.stationId ?? ''} Session Log`}
        subtitle={historyStation?.location}
        maxWidthClass="max-w-2xl"
      >
        {loadingHistory ? (
          <p className="py-6 text-center text-xs text-slate-400">Loading station sessions...</p>
        ) : stationSessions.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No charging sessions recorded at this station yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {stationSessions.map((s) => (
              <div
                key={s.sessionId}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Session #{s.sessionId}</span>
                    <Badge tone={sessionStatusTone(s.sessionStatus)}>{s.sessionStatus}</Badge>
                    <span className="text-slate-400">User #{s.userId}</span>
                  </div>
                  <p className="mt-1 text-slate-400">Started {formatDateTime(s.createdAt)}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-semibold text-cyan-300">{formatKwh(s.energyConsumed)}</p>
                  <p className="text-slate-400">{formatKw(s.powerAllocatedKw)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
