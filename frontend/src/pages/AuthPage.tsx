import React, { useState } from 'react';
import { Activity, Lock, Mail, ShieldCheck, User, Zap } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import type { Role } from '../types/api';

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('USER');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      if (mode === 'login') {
        const user = await login({ email, password });
        notify('success', `Welcome back, ${user.name}`, `Signed in as ${user.role}`);
      } else {
        const user = await register({ name, email, password, role });
        notify('success', 'Account created', `Registered ${user.email} as ${user.role}`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.validationErrors) setFieldErrors(err.validationErrors);
      } else {
        setError('Unable to reach API Gateway on port 8080. Ensure backend services are running.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-slate-950 px-4 py-12 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/20 via-slate-950 to-slate-950" />

      <div className="relative mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left architecture showcase */}
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Zap className="h-3.5 w-3.5" />
            VoltGrid Infrastructure Platform
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Distributed EV Charging &amp; Grid Load Balancing
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Real-time station telemetry, dynamic power allocation, peak-load pricing, and stateless
            JWT security routed through Spring Cloud Gateway &amp; Netflix Eureka.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { label: 'API Gateway', value: 'Spring Cloud :8080' },
              { label: 'Discovery', value: 'Netflix Eureka :8761' },
              { label: 'Microservices', value: 'User • Station • Session • Billing' },
              { label: 'Dynamic Tariff', value: '1.00x / 1.25x / 1.50x' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3.5"
              >
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  {item.label}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-200">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right auth card */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl shadow-black/60 backdrop-blur sm:p-8">
            <div className="mb-6 flex rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setFieldErrors({});
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                  mode === 'login'
                    ? 'bg-slate-800 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setFieldErrors({});
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                  mode === 'register'
                    ? 'bg-slate-800 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-rose-400">{fieldErrors.name}</p>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="driver@voltgrid.io"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.password}</p>
                )}
              </div>

              {mode === 'register' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Account Role
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { value: 'USER', label: 'EV Driver', desc: 'Plug-in & Pay' },
                        { value: 'OPERATOR', label: 'Operator', desc: 'Manage Grid' },
                        { value: 'ADMIN', label: 'Admin', desc: 'Full Control' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setRole(opt.value)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          role === opt.value
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-200'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[10px] opacity-75">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting
                  ? 'Authenticating...'
                  : mode === 'login'
                  ? 'Sign In to VoltGrid'
                  : 'Register & Obtain JWT'}
              </button>
            </form>

            <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3.5 py-2.5 text-[11px] text-slate-400">
              <Activity className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                First time running? Switch to <strong className="text-slate-200">Create Account</strong>{' '}
                to register an Admin or EV Driver directly against <code className="text-emerald-300">/api/auth/register</code>.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
