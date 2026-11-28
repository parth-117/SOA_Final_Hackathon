import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Receipt } from 'lucide-react';
import { ApiError } from '../../api/client';
import { billingApi } from '../../api/voltgrid';
import { Badge, paymentStatusTone } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { formatCurrency, formatDateTime, formatKwh } from '../../utils/format';
import type { BillingResponse, StationResponse } from '../../types/api';

interface MyPaymentsViewProps {
  billings: BillingResponse[];
  stations: StationResponse[];
  onRefresh: () => void;
}

const PAYMENT_METHODS = ['CARD', 'UPI', 'CORPORATE_WALLET', 'EV_PASS'] as const;

export const MyPaymentsView: React.FC<MyPaymentsViewProps> = ({
  billings,
  stations,
  onRefresh,
}) => {
  const { notify } = useToast();
  const [payTarget, setPayTarget] = useState<BillingResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>('CARD');
  const [paying, setPaying] = useState(false);

  const stationMap = useMemo(() => {
    const m = new Map<number, StationResponse>();
    stations.forEach((s) => m.set(s.stationId, s));
    return m;
  }, [stations]);

  const sorted = useMemo(
    () => [...billings].sort((a, b) => b.billingId - a.billingId),
    [billings]
  );

  const summary = useMemo(() => {
    let paid = 0;
    let due = 0;
    for (const b of billings) {
      if (b.paymentStatus === 'PAID') paid += Number(b.totalCost || 0);
      if (b.paymentStatus === 'PENDING') due += Number(b.totalCost || 0);
    }
    return { paid, due };
  }, [billings]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaying(true);
    try {
      const paid = await billingApi.pay(payTarget.billingId, { paymentMethod });
      notify(
        'success',
        'Payment confirmed',
        `Receipt #${paid.billingId} (${formatCurrency(paid.totalCost)}) settled`
      );
      setPayTarget(null);
      onRefresh();
    } catch (err) {
      notify('error', 'Payment failed', err instanceof ApiError ? err.message : undefined);
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white">Payments &amp; Receipts</h1>
        <p className="text-xs text-slate-400">
          Pay pending charging bills and review your transaction history
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-xs text-slate-400">Outstanding Balance</p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              summary.due > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {formatCurrency(summary.due)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-xs text-slate-400">Total Paid</p>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {formatCurrency(summary.paid)}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="mb-4 text-sm font-semibold text-white">All Receipts</h2>
        {sorted.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center text-xs text-slate-500">
            <Receipt className="mb-2 h-7 w-7 text-slate-600" />
            No invoices yet. Complete a charging session to receive your bill.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {sorted.map((b) => {
              const st = b.stationId ? stationMap.get(b.stationId) : undefined;
              return (
                <div
                  key={b.billingId}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {st ? st.location : `Charging Session #${b.sessionId}`}
                      </span>
                      <Badge tone={paymentStatusTone(b.paymentStatus)} dot>
                        {b.paymentStatus}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Invoice #{b.billingId} • {formatKwh(b.energyConsumed)} at $
                      {Number(b.ratePerKwh).toFixed(2)}/kWh ({Number(b.peakMultiplier).toFixed(2)}x) •{' '}
                      {formatDateTime(b.timestamp)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-bold text-white tabular-nums">
                      {formatCurrency(b.totalCost)}
                    </span>
                    {b.paymentStatus === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => setPayTarget(b)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Pay Now
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Pay Receipt #${payTarget?.billingId ?? ''}`}
        subtitle={payTarget ? `Session #${payTarget.sessionId} • ${formatKwh(payTarget.energyConsumed)}` : undefined}
      >
        {payTarget && (
          <form onSubmit={handlePay} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <span className="text-sm text-slate-300">Amount Due</span>
              <span className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {formatCurrency(payTarget.totalCost)}
              </span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Choose Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      paymentMethod === m
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    {m.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={paying}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {paying ? 'Processing...' : `Pay ${formatCurrency(payTarget.totalCost)}`}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
