import React, { useEffect, useState } from 'react';
import { BatteryCharging, Zap } from 'lucide-react';
import { ApiError } from '../api/client';
import { sessionApi } from '../api/voltgrid';
import { useAuth } from '../context/AuthContext';
import { Modal } from './Modal';
import { useToast } from './Toast';
import type { SessionResponse, StationResponse } from '../types/api';

interface PlugInModalProps {
  open: boolean;
  onClose: () => void;
  stations: StationResponse[];
  initialStationId?: number | null;
  onSuccess: (session: SessionResponse) => void;
}

export const PlugInModal: React.FC<PlugInModalProps> = ({
  open,
  onClose,
  stations,
  initialStationId,
  onSuccess,
}) => {
  const { isStaff } = useAuth();
  const { notify } = useToast();

  const availableStations = stations.filter(
    (s) => s.status === 'AVAILABLE' || (s.status === 'CHARGING' && s.availablePower > 0)
  );

  const [stationId, setStationId] = useState<string>('');
  const [requestedPowerKw, setRequestedPowerKw] = useState<string>('50');
  const [targetUserId, setTargetUserId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const preferred =
      initialStationId && availableStations.some((s) => s.stationId === initialStationId)
        ? initialStationId
        : availableStations[0]?.stationId;
    setStationId(preferred ? String(preferred) : '');
    const st = availableStations.find((s) => s.stationId === preferred);
    if (st) {
      setRequestedPowerKw(String(Math.min(50, st.availablePower)));
    } else {
      setRequestedPowerKw('50');
    }
    setTargetUserId('');
  }, [open, initialStationId]);

  const selectedStation = availableStations.find((s) => String(s.stationId) === stationId);

  const handleStationChange = (newId: string) => {
    setStationId(newId);
    const st = availableStations.find((s) => String(s.stationId) === newId);
    if (st) {
      setRequestedPowerKw(String(Math.min(50, Math.max(1, Math.floor(st.availablePower)))));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stationId) {
      setError('Please select an available charging station.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const parsedPower = requestedPowerKw.trim() ? Number(requestedPowerKw) : undefined;
      const parsedUser = isStaff && targetUserId.trim() ? Number(targetUserId) : undefined;
      const created = await sessionApi.plugIn({
        stationId: Number(stationId),
        requestedPowerKw: parsedPower,
        userId: parsedUser,
      });
      notify(
        'success',
        `Session #${created.sessionId} started`,
        `Allocated ${created.powerAllocatedKw} kW at Station #${created.stationId}`
      );
      onSuccess(created);
      onClose();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to start charging session';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Plug-In & Start Charging Session"
      subtitle="Allocates grid load via Station Service and initiates an active session"
    >
      {availableStations.length === 0 ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          No charging stations currently have available power capacity. Set a station to{' '}
          <span className="font-mono font-semibold">AVAILABLE</span> or create a new station first.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Charging Station
            </label>
            <select
              value={stationId}
              onChange={(e) => handleStationChange(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {availableStations.map((st) => (
                <option key={st.stationId} value={st.stationId}>
                  #{st.stationId} — {st.location} ({st.connectorType} • {st.availablePower.toFixed(1)} kW free)
                </option>
              ))}
            </select>
          </div>

          {selectedStation && (
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
              <div>
                <p className="text-slate-500">Capacity</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-200 tabular-nums">
                  {selectedStation.powerCapacity.toFixed(1)} kW
                </p>
              </div>
              <div>
                <p className="text-slate-500">Available</p>
                <p className="mt-0.5 font-mono font-semibold text-emerald-400 tabular-nums">
                  {selectedStation.availablePower.toFixed(1)} kW
                </p>
              </div>
              <div>
                <p className="text-slate-500">Connector</p>
                <p className="mt-0.5 font-mono font-semibold text-cyan-300">
                  {selectedStation.connectorType}
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Requested Power (kW)
            </label>
            <div className="relative">
              <Zap className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-emerald-400" />
              <input
                type="number"
                step="0.5"
                min="1"
                max={selectedStation ? selectedStation.availablePower : undefined}
                value={requestedPowerKw}
                onChange={(e) => setRequestedPowerKw(e.target.value)}
                placeholder="Defaults to min(50 kW, available)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3.5 text-sm text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Leave blank to auto-allocate up to 50 kW based on remaining station capacity.
            </p>
          </div>

          {isStaff && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Target User ID <span className="text-slate-500">(optional, staff override)</span>
              </label>
              <input
                type="number"
                min="1"
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                placeholder="Defaults to your user ID"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <BatteryCharging className="h-4 w-4" />
              {submitting ? 'Allocating Load...' : 'Plug In & Start'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
