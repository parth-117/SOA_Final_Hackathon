import React from 'react';
import { getPeakMultiplierForUtilization } from '../utils/format';

interface GridGaugeProps {
  utilizationPercent: number;
  totalActiveLoadKw: number;
  totalCapacityKw: number;
  stabilityStatus: string;
}

export const GridGauge: React.FC<GridGaugeProps> = ({
  utilizationPercent,
  totalActiveLoadKw,
  totalCapacityKw,
  stabilityStatus,
}) => {
  const clamped = Math.max(0, Math.min(100, utilizationPercent));
  const radius = 72;
  const circumference = Math.PI * radius; // semicircle
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 85 ? '#f43f5e' : clamped >= 65 ? '#f59e0b' : '#10b981';
  const multiplier = getPeakMultiplierForUtilization(clamped);

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-32 w-48">
        <svg viewBox="0 0 180 105" className="h-full w-full overflow-visible">
          <path
            d="M 18 90 A 72 72 0 0 1 162 90"
            fill="none"
            stroke="#1e293b"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M 18 90 A 72 72 0 0 1 162 90"
            fill="none"
            stroke={strokeColor}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.5s ease, stroke 0.3s ease' }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="text-3xl font-bold tracking-tight text-slate-100 tabular-nums">
            {utilizationPercent.toFixed(1)}%
          </span>
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {stabilityStatus} • {multiplier.toFixed(2)}x tariff
          </span>
        </div>
      </div>
      <div className="mt-3 flex w-full items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
        <span>
          Active:{' '}
          <strong className="font-mono text-slate-200 tabular-nums">
            {totalActiveLoadKw.toFixed(1)} kW
          </strong>
        </span>
        <span>
          Capacity:{' '}
          <strong className="font-mono text-slate-200 tabular-nums">
            {totalCapacityKw.toFixed(1)} kW
          </strong>
        </span>
      </div>
    </div>
  );
};
