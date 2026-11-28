import React from 'react';
import type { PaymentStatus, Role, SessionStatus, StationStatus } from '../types/api';

type BadgeTone = 'emerald' | 'cyan' | 'amber' | 'rose' | 'slate' | 'violet';

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30',
  cyan: 'bg-cyan-500/15 text-cyan-300 ring-1 ring-inset ring-cyan-500/30',
  amber: 'bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30',
  rose: 'bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/30',
  slate: 'bg-slate-700/40 text-slate-300 ring-1 ring-inset ring-slate-600/50',
  violet: 'bg-violet-500/15 text-violet-300 ring-1 ring-inset ring-violet-500/30',
};

export const Badge: React.FC<{ tone: BadgeTone; children: React.ReactNode; dot?: boolean }> = ({
  tone,
  children,
  dot = false,
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide ${TONE_CLASSES[tone]}`}
  >
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
    {children}
  </span>
);

export function stationStatusTone(status: StationStatus): BadgeTone {
  switch (status) {
    case 'AVAILABLE':
      return 'emerald';
    case 'CHARGING':
      return 'cyan';
    case 'MAINTENANCE':
      return 'amber';
    case 'OFFLINE':
      return 'rose';
  }
}

export function sessionStatusTone(status: SessionStatus): BadgeTone {
  switch (status) {
    case 'ACTIVE':
      return 'cyan';
    case 'COMPLETED':
      return 'emerald';
    case 'CANCELLED':
      return 'slate';
  }
}

export function paymentStatusTone(status: PaymentStatus): BadgeTone {
  switch (status) {
    case 'PAID':
      return 'emerald';
    case 'PENDING':
      return 'amber';
    case 'FAILED':
      return 'rose';
    case 'REFUNDED':
      return 'violet';
  }
}

export function gridStabilityTone(stability: string): BadgeTone {
  switch (stability) {
    case 'STABLE':
      return 'emerald';
    case 'HIGH_LOAD':
      return 'amber';
    case 'CRITICAL':
      return 'rose';
    default:
      return 'slate';
  }
}

export function roleTone(role: Role): BadgeTone {
  switch (role) {
    case 'ADMIN':
      return 'violet';
    case 'OPERATOR':
      return 'cyan';
    case 'USER':
      return 'emerald';
  }
}
