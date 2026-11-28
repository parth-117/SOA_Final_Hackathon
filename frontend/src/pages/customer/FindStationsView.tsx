import React, { useMemo, useState } from 'react';
import { BatteryCharging, MapPin, Search, Zap } from 'lucide-react';
import { Badge, stationStatusTone } from '../../components/Badge';
import { formatKw } from '../../utils/format';
import type { ConnectorType, StationResponse } from '../../types/api';

interface FindStationsViewProps {
  stations: StationResponse[];
  onOpenPlugIn: (stationId: number) => void;
}

const CONNECTORS: ('ALL' | ConnectorType)[] = ['ALL', 'CCS2', 'NACS', 'TYPE2', 'CHADEMO'];

export const FindStationsView: React.FC<FindStationsViewProps> = ({
  stations,
  onOpenPlugIn,
}) => {
  const [query, setQuery] = useState('');
  const [connector, setConnector] = useState<'ALL' | ConnectorType>('ALL');
  const [readyOnly, setReadyOnly] = useState(true);

  const filtered = useMemo(() => {
    return stations.filter((s) => {
      const isReady = s.status === 'AVAILABLE' || (s.status === 'CHARGING' && s.availablePower > 0);
      if (readyOnly && !isReady) return false;
      if (connector !== 'ALL' && s.connectorType !== connector) return false;
      if (query.trim() && !s.location.toLowerCase().includes(query.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [stations, readyOnly, connector, query]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white">Find a Charging Station</h1>
        <p className="text-xs text-slate-400">
          Filter by city, hub name, or connector type and plug in immediately
        </p>
      </div>

      {/* Clean Search & Pill Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city or station name..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-10 pr-4 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CONNECTORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setConnector(c)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                connector === c
                  ? 'bg-emerald-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
              }`}
            >
              {c}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setReadyOnly((v) => !v)}
            className={`ml-1 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              readyOnly
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border border-slate-700 bg-slate-950 text-slate-400'
            }`}
          >
            Available Only
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 text-center">
          <MapPin className="h-8 w-8 text-slate-600" />
          <p className="mt-2 text-sm font-medium text-slate-300">No stations match your search</p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing filters or toggling &ldquo;Available Only&rdquo; off.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((st) => {
            const canPlugIn =
              st.status === 'AVAILABLE' || (st.status === 'CHARGING' && st.availablePower > 0);
            return (
              <div
                key={st.stationId}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 transition hover:border-emerald-500/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Badge tone="slate">{st.connectorType}</Badge>
                    <Badge tone={stationStatusTone(st.status)} dot>
                      {st.status}
                    </Badge>
                  </div>

                  <h3 className="mt-3 flex items-center gap-2 text-base font-semibold text-white">
                    <MapPin className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span className="truncate">{st.location}</span>
                  </h3>

                  <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="text-slate-500">Available Power</span>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                        {formatKw(st.availablePower)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500">Max Output</span>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-slate-200 tabular-nums">
                        {formatKw(st.powerCapacity)}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canPlugIn}
                  onClick={() => onOpenPlugIn(st.stationId)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  {canPlugIn ? (
                    <>
                      <BatteryCharging className="h-4 w-4" />
                      Start Charging
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4" />
                      Currently Unavailable
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
