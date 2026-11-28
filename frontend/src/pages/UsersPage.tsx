import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, RefreshCw, Shield, Trash2, UserCheck, Users } from 'lucide-react';
import { ApiError } from '../api/client';
import { userApi } from '../api/voltgrid';
import { Badge, roleTone } from '../components/Badge';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import type { Role, UserResponse } from '../types/api';

const ROLES: Role[] = ['USER', 'OPERATOR', 'ADMIN'];

export const UsersPage: React.FC = () => {
  const { user, isStaff, isAdmin, refreshUser } = useAuth();
  const { notify } = useToast();

  // Profile form state
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Directory (staff only)
  const [directory, setDirectory] = useState<UserResponse[]>([]);
  const [loadingDir, setLoadingDir] = useState(false);
  const [editingUser, setEditingUser] = useState<UserResponse | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<Role>('USER');
  const [savingUser, setSavingUser] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [user]);

  const loadDirectory = useCallback(async () => {
    if (!isStaff) return;
    setLoadingDir(true);
    try {
      const list = await userApi.getAll();
      setDirectory(list);
    } catch (err) {
      notify(
        'error',
        'Failed to load users',
        err instanceof ApiError ? err.message : 'Unable to fetch user directory'
      );
    } finally {
      setLoadingDir(false);
    }
  }, [isStaff, notify]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      await userApi.update(user.userId, {
        name: name.trim(),
        email: email.trim(),
        password: password.trim() ? password : undefined,
      });
      setPassword('');
      await refreshUser();
      if (isStaff) await loadDirectory();
      notify('success', 'Profile updated');
    } catch (err) {
      notify(
        'error',
        'Profile update failed',
        err instanceof ApiError ? err.message : 'Unable to update profile'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const openEditUser = (u: UserResponse) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditEmail(u.email);
    setEditRole(u.role);
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    try {
      await userApi.update(editingUser.userId, {
        name: editName.trim(),
        email: editEmail.trim(),
        role: isAdmin ? editRole : undefined,
      });
      notify('success', `User #${editingUser.userId} updated`);
      setEditingUser(null);
      await loadDirectory();
      if (editingUser.userId === user?.userId) {
        await refreshUser();
      }
    } catch (err) {
      notify(
        'error',
        'Update failed',
        err instanceof ApiError ? err.message : 'Unable to update user'
      );
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (u: UserResponse) => {
    if (!window.confirm(`Delete user #${u.userId} (${u.email})?`)) return;
    try {
      await userApi.remove(u.userId);
      notify('success', `User #${u.userId} deleted`);
      await loadDirectory();
    } catch (err) {
      notify(
        'error',
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete user'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white">Account &amp; User Management</h2>
        <p className="text-xs text-slate-400">
          Stateless JWT profile management and RBAC directory backed by User Service
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">My Profile</h3>
                <p className="text-xs text-slate-400">User ID #{user?.userId}</p>
              </div>
            </div>
            {user && <Badge tone={roleTone(user.role)}>{user.role}</Badge>}
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                New Password <span className="text-slate-500">(leave blank to keep current)</span>
              </label>
              <input
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingProfile ? 'Updating...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        {/* User Directory (Staff) */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-white">Platform User Directory</h3>
            </div>
            {isStaff && (
              <button
                type="button"
                onClick={loadDirectory}
                disabled={loadingDir}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                <RefreshCw className={`h-3 w-3 ${loadingDir ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
          </div>

          {!isStaff ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 p-6 text-center">
              <Shield className="h-7 w-7 text-slate-600" />
              <p className="mt-2 text-sm font-medium text-slate-300">
                Staff Access Required
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Your role is <span className="font-mono text-emerald-400">{user?.role}</span>. Only{' '}
                <span className="font-mono">OPERATOR</span> or{' '}
                <span className="font-mono">ADMIN</span> accounts can list and manage all users.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-4">ID</th>
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">Role</th>
                    {isAdmin && <th className="py-2.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {directory.map((u) => (
                    <tr key={u.userId} className="hover:bg-slate-800/30">
                      <td className="py-3 pr-4 font-mono text-slate-400">#{u.userId}</td>
                      <td className="py-3 pr-4 font-medium text-slate-100">{u.name}</td>
                      <td className="py-3 pr-4 text-slate-300">{u.email}</td>
                      <td className="py-3 pr-4">
                        <Badge tone={roleTone(u.role)}>{u.role}</Badge>
                      </td>
                      {isAdmin && (
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditUser(u)}
                              className="rounded-lg border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
                              title="Edit user"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={u.userId === user?.userId}
                              onClick={() => handleDeleteUser(u)}
                              className="rounded-lg border border-rose-500/30 p-1 text-rose-400 hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                              title="Delete user"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Admin Edit User Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Manage User #${editingUser?.userId ?? ''}`}
      >
        <form onSubmit={handleSaveUserEdit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Email</label>
            <input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          {isAdmin && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Role</label>
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as Role)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingUser ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
