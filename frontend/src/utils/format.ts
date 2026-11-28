export function formatKw(value?: number | null): string {
  if (value == null || Number.isNaN(value)) return '0.0 kW';
  return `${value.toFixed(1)} kW`;
}

export function formatKwh(value?: number | null): string {
  if (value == null || Number.isNaN(value)) return '0.00 kWh';
  return `${value.toFixed(2)} kWh`;
}

export function formatCurrency(value?: number | null): string {
  if (value == null || Number.isNaN(value)) return '$0.00';
  return `$${value.toFixed(2)}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getPeakMultiplierForUtilization(utilizationPercent: number): number {
  if (utilizationPercent >= 85) return 1.5;
  if (utilizationPercent >= 65) return 1.25;
  return 1.0;
}
