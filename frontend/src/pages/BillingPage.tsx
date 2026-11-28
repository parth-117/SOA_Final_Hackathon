import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Edit3,
  Plus,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { billingApi } from '../api/voltgrid';
import { Badge, paymentStatusTone } from '../components/Badge';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime, formatKwh } from '../utils/format';
import type { BillingResponse, PaymentStatus } from '../types/api';

interface BillingPageProps {
  billings: BillingResponse[];
  onRefresh: () => void;
}

const PAYMENT_STATUSES: PaymentStatus[] = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'];
const PAYMENT_METHODS = ['CARD', 'UPI', 'CORPORATE_WALLET', 'EV_PASS'] as const;

export const BillingPage: React.FC<BillingPageProps> = ({ billings, onRefresh }) => {
  const { isStaff } = useAuth();
  const { notify } = useToast();

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sessionLookup, setSessionLookup] = useState('');
  const [lookedUpInvoice, setLookedUpInvoice] = useState<BillingResponse | null>(null);

  // Pay modal
  const [payTarget, setPayTarget] = useState<BillingResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>('CARD');
  const [paying, setPaying] = useState(false);

  // Staff create billing modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newSessionId, setNewSessionId] = useState('');
  const [newUserId, setNewUserId] = useState('');
  const [newStationId, setNewStationId] = useState('');
  const [newEnergy, setNewEnergy] = useState('20');
  const [newUtil, setNewUtil] = useState('50');
  const [creating, setCreating] = useState(false);

  // Staff edit billing modal
  const [editTarget, setEditTarget] = useState<BillingResponse | null>(null);
  const [editCost, setEditCost] = useState('');
  const [editStatus, setEditStatus] = useState<PaymentStatus>('PENDING');
  const [savingEdit, setSavingEdit] = useState(false);

  const filtered = useMemo(() => {
    const sorted = [...billings].sort((a, b) => b.billingId - a.billingId);
    if (statusFilter === 'ALL') return sorted;
    return sorted.filter((b) => b.paymentStatus === statusFilter);
  }, [billings, statusFilter]);

  const totals = useMemo(() => {
    let paid = 0;
    let pending = 0;
    for (const b of billings) {
      const amount = Number(b.totalCost || 0);
      if (b.paymentStatus === 'PAID') paid += amount;
      if (b.paymentStatus === 'PENDING') pending += amount;
    }
    return { paid, pending };
  }, [billings]);

  const handleLookupBySession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionLookup.trim()) return;
    try {
      const res = await billingApi.getBySessionId(Number(sessionLookup));
      setLookedUpInvoice(res);
    } catch (err) {
      setLookedUpInvoice(null);
      notify(
        'error',
        'Invoice not found',
        err instanceof ApiError ? err.message : 'No billing found for that session ID'
      );
    }
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaying(true);
    try {
      const paid = await billingApi.pay(payTarget.billingId, { paymentMethod });
      notify(
        'success',
        `Invoice #${paid.billingId} paid`,
        `${formatCurrency(paid.totalCost)} settled via ${paymentMethod}`
      );
      if (lookedUpInvoice?.billingId === paid.billingId) {
        setLookedUpInvoice(paid);
      }
      setPayTarget(null);
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Payment failed',
        err instanceof ApiError ? err.message : 'Unable to process payment'
      );
    } finally {
      setPaying(false);
    }
  };

  const handleCreateBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await billingApi.create({
        sessionId: Number(newSessionId),
        userId: newUserId.trim() ? Number(newUserId) : undefined,
        stationId: newStationId.trim() ? Number(newStationId) : undefined,
        energyConsumed: Number(newEnergy),
        gridUtilizationPercent: newUtil.trim() ? Number(newUtil) : undefined,
      });
      notify(
        'success',
        `Invoice #${created.billingId} generated`,
        `Total ${formatCurrency(created.totalCost)}`
      );
      setCreateOpen(false);
      setNewSessionId('');
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Failed to create invoice',
        err instanceof ApiError ? err.message : 'Unable to create billing record'
      );
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (b: BillingResponse) => {
    setEditTarget(b);
    setEditCost(String(b.totalCost));
    setEditStatus(b.paymentStatus);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await billingApi.update(editTarget.billingId, {
        totalCost: Number(editCost),
        paymentStatus: editStatus,
      });
      notify('success', `Invoice #${editTarget.billingId} updated`);
      setEditTarget(null);
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Update failed',
        err instanceof ApiError ? err.message : 'Unable to update billing'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteBilling = async (b: BillingResponse) => {
    if (!window.confirm(`Delete invoice #${b.billingId}?`)) return;
    try {
      await billingApi.remove(b.billingId);
      notify('success', `Invoice #${b.billingId} deleted`);
      onRefresh();
    } catch (err) {
      notify(
        'error',
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete billing'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Dynamic Billing &amp; Invoices</h2>
          <p className="text-xs text-slate-400">
            Peak-multiplier invoicing ($0.32/kWh base × grid load tier) and instant settlement
          </p>
        </div>
        {isStaff && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Create Manual Invoice
          </button>
        )}
      </div>

      {/* Summary + Session Lookup */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-3">
          <p className="text-xs text-slate-400">Settled Volume</p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {formatCurrency(totals.paid)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-3">
          <p className="text-xs text-slate-400">Pending Balance</p>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {formatCurrency(totals.pending)}
          </p>
        </div>
        <form
          onSubmit={handleLookupBySession}
          className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-6"
        >
          <label className="text-xs font-medium text-slate-300">
            Lookup Invoice by Session ID
          </label>
          <div className="mt-2 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="number"
                min="1"
                value={sessionLookup}
                onChange={(e) => setSessionLookup(e.target.value)}
                placeholder="Enter session ID (e.g. 1)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700"
            >
              Find Invoice
            </button>
          </div>
          {lookedUpInvoice && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs">
              <span>
                <strong>Invoice #{lookedUpInvoice.billingId}</strong> (Session #{lookedUpInvoice.sessionId}) •{' '}
                {formatCurrency(lookedUpInvoice.totalCost)}
              </span>
              <div className="flex items-center gap-2">
                <Badge tone={paymentStatusTone(lookedUpInvoice.paymentStatus)}>
                  {lookedUpInvoice.paymentStatus}
                </Badge>
                {lookedUpInvoice.paymentStatus === 'PENDING' && (
                  <button
                    type="button"
                    onClick={() => setPayTarget(lookedUpInvoice)}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 font-semibold text-slate-950"
                  >
                    Pay Now
                  </button>
                )}
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Invoices Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Billing Ledger</h3>
          <div className="flex items-center gap-1.5">
            {(['ALL', ...PAYMENT_STATUSES] as const).map((st) => (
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
                <th className="py-2.5 pr-4">Invoice</th>
                <th className="py-2.5 pr-4">Session</th>
                <th className="py-2.5 pr-4">User / Station</th>
                <th className="py-2.5 pr-4">Energy</th>
                <th className="py-2.5 pr-4">Rate × Peak</th>
                <th className="py-2.5 pr-4">Total Cost</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Timestamp</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    <Receipt className="mx-auto mb-2 h-6 w-6 text-slate-600" />
                    No invoices found. Complete an active charging session to auto-generate an invoice.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.billingId} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-4 font-mono font-semibold text-white">
                      #{b.billingId}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-300">#{b.sessionId}</td>
                    <td className="py-3 pr-4 text-slate-400">
                      User #{b.userId ?? '—'} • St #{b.stationId ?? '—'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-cyan-300 tabular-nums">
                      {formatKwh(b.energyConsumed)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-300 tabular-nums">
                      ${Number(b.ratePerKwh).toFixed(2)} × {Number(b.peakMultiplier).toFixed(2)}x
                    </td>
                    <td className="py-3 pr-4 font-mono font-semibold text-white tabular-nums">
                      {formatCurrency(b.totalCost)}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={paymentStatusTone(b.paymentStatus)} dot>
                        {b.paymentStatus}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{formatDateTime(b.timestamp)}</td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {b.paymentStatus !== 'PAID' && (
                          <button
                            type="button"
                            onClick={() => setPayTarget(b)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                          >
                            <CreditCard className="h-3 w-3" />
                            Pay
                          </button>
                        )}
                        {isStaff && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(b)}
                              className="rounded-lg border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
                              title="Edit invoice"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBilling(b)}
                              className="rounded-lg border border-rose-500/30 p-1 text-rose-400 hover:bg-rose-500/15"
                              title="Delete invoice"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pay Invoice Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Pay Invoice #${payTarget?.billingId ?? ''}`}
        subtitle={payTarget ? `Session #${payTarget.sessionId} • ${formatKwh(payTarget.energyConsumed)}` : undefined}
      >
        {payTarget && (
          <form onSubmit={handlePay} className="space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Energy Consumed</span>
                <span className="font-mono text-slate-200">{formatKwh(payTarget.energyConsumed)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                <span>Tariff ({Number(payTarget.peakMultiplier).toFixed(2)}x Peak)</span>
                <span className="font-mono text-slate-200">
                  ${(Number(payTarget.ratePerKwh) * Number(payTarget.peakMultiplier)).toFixed(3)} / kWh
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3">
                <span className="text-sm font-medium text-slate-200">Total Due</span>
                <span className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
                  {formatCurrency(payTarget.totalCost)}
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Payment Method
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
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {m.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={paying}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {paying ? 'Processing...' : `Confirm Pay ${formatCurrency(payTarget.totalCost)}`}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Staff Create Manual Billing Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Manual Invoice"
        subtitle="Generates a dynamic peak-priced billing record for a session"
      >
        <form onSubmit={handleCreateBilling} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Session ID *</label>
              <input
                type="number"
                required
                min="1"
                value={newSessionId}
                onChange={(e) => setNewSessionId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">User ID</label>
              <input
                type="number"
                min="1"
                value={newUserId}
                onChange={(e) => setNewUserId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Station ID</label>
              <input
                type="number"
                min="1"
                value={newStationId}
                onChange={(e) => setNewStationId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Energy Consumed (kWh) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.1"
                value={newEnergy}
                onChange={(e) => setNewEnergy(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Grid Utilization (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={newUtil}
                onChange={(e) => setNewUtil(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Invoice'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Staff Edit Billing Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Invoice #${editTarget?.billingId ?? ''}`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Total Cost ($)</label>
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={editCost}
              onChange={(e) => setEditCost(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 tabular-nums focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Payment Status
            </label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as PaymentStatus)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {PAYMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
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
