import React, { useEffect, useState } from 'react';
import {
  gasListUsers,
  gasSaveUser,
  SessionExpiredError,
  SheetLoginSession,
  SheetLoginUpdate,
  SheetLoginUser,
} from '../services/appsScriptService';
import { UserRole } from '../types/courier';

const EMPTY_USER: SheetLoginUpdate = { name: '', username: '', password: '', role: 'Employee' };
const USERS_CACHE_KEY = 'pasmin_users_cache_v1';
const inputClass = 'mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs';

function readCachedUsers(session: SheetLoginSession): SheetLoginUser[] | null {
  try {
    const raw = sessionStorage.getItem(USERS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url: string; username: string; users: SheetLoginUser[]; loadedAt: number };
    if (parsed.url !== session.url || parsed.username !== session.user.username) return null;
    if (Date.now() - parsed.loadedAt > 120000) return null;
    return parsed.users;
  } catch {
    return null;
  }
}

function writeCachedUsers(session: SheetLoginSession, users: SheetLoginUser[]) {
  try {
    sessionStorage.setItem(USERS_CACHE_KEY, JSON.stringify({
      url: session.url,
      username: session.user.username,
      users,
      loadedAt: Date.now(),
    }));
  } catch {
    // ignore
  }
}

export function UserManagementPage({ session, roles, refreshKey, onSignOut }: {
  session: SheetLoginSession;
  roles: UserRole[];
  refreshKey: number;
  onSignOut: () => void;
}) {
  const [users, setUsers] = useState<SheetLoginUser[]>(() => readCachedUsers(session) || []);
  const [form, setForm] = useState<SheetLoginUpdate>(EMPTY_USER);
  const [loading, setLoading] = useState(() => !readCachedUsers(session));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const selectedRole = form.originalUsername || roles.includes(form.role) ? form.role : roles[0];
  const self = form.originalUsername?.toLowerCase() === session.user.username.toLowerCase();

  useEffect(() => {
    const cached = refreshKey === 0 ? readCachedUsers(session) : null;
    if (cached) {
      setUsers(cached);
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    gasListUsers(session)
      .then((rows) => {
        if (!current) return;
        setUsers(rows);
        writeCachedUsers(session, rows);
      })
      .catch((err) => {
        if (!current) return;
        if (err instanceof SessionExpiredError) { onSignOut(); return; }
        setError(err instanceof Error ? err.message : 'Could not load users.');
      })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [session, refreshKey, onSignOut]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRole) return;
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const saved = await gasSaveUser(session, { ...form, role: selectedRole });
      if (self && form.password) {
        onSignOut();
        return;
      }
      setUsers((previous) => {
        const next = form.originalUsername
          ? previous.map((entry) => entry.username === form.originalUsername ? saved : entry)
          : [...previous, saved];
        writeCachedUsers(session, next);
        return next;
      });
      setForm(EMPTY_USER);
      setSuccess('User saved to the logins tab.');
    } catch (err) {
      if (err instanceof SessionExpiredError) { onSignOut(); return; }
      setError(err instanceof Error ? err.message : 'Could not save user.');
    } finally {
      setSaving(false);
    }
  }

  function edit(entry: SheetLoginUser) {
    setError('');
    setSuccess('');
    setForm({ originalUsername: entry.username, name: entry.name, username: entry.username, role: entry.role, password: '' });
  }

  return (
    <section className="space-y-4">
      <form onSubmit={save} className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold">{form.originalUsername ? 'Edit User' : 'Add User'}</h2>
        <fieldset disabled={loading || saving} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <label className="text-xs font-medium">Name
              <input className={inputClass} value={form.name} required maxLength={100}
                onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <label className="text-xs font-medium">User Name
              <input className={inputClass} value={form.username} required maxLength={100} readOnly={self}
                onChange={(event) => setForm({ ...form, username: event.target.value })} />
            </label>
            <label className="text-xs font-medium">Password
              <input className={inputClass} type="password" autoComplete="new-password" value={form.password}
                required={!form.originalUsername} minLength={6} maxLength={256}
                placeholder={form.originalUsername ? 'Keep existing if blank' : 'At least 6 characters'}
                onChange={(event) => setForm({ ...form, password: event.target.value })} />
            </label>
            <label className="text-xs font-medium">Role
              <select className={inputClass} value={selectedRole || ''} disabled={self || !roles.length}
                onChange={(event) => setForm({ ...form, role: event.target.value as UserRole })}>
                {selectedRole && !roles.includes(selectedRole) && <option>{selectedRole}</option>}
                {roles.map((role) => <option key={role}>{role}</option>)}
              </select>
            </label>
            <div className="text-xs font-medium">Access Type
              <div className="mt-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">Full</div>
            </div>
          </div>
          <div className="flex gap-2">
            <button className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60" type="submit" disabled={!selectedRole}>
              {saving ? 'Saving...' : 'Save User'}
            </button>
            {form.originalUsername && (
              <button className="rounded-md border border-slate-300 px-3 py-1.5 text-xs" type="button"
                onClick={() => setForm(EMPTY_USER)}>Cancel</button>
            )}
          </div>
        </fieldset>
        {error && <p role="alert" className="mt-3 text-xs text-rose-700">{error}</p>}
        {success && <p role="status" className="mt-3 text-xs text-emerald-700">{success}</p>}
      </form>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-700">
            <tr>{['Name', 'User Name', 'Role', 'Access Type', 'Actions'].map((heading) => (
              <th key={heading} scope="col" className="px-3 py-2">{heading}</th>
            ))}</tr>
          </thead>
          <tbody>
            {users.map((entry, index) => (
              <tr key={entry.username + ':' + index} className="border-t border-slate-100">
                <td className="px-3 py-2">{entry.name}</td>
                <td className="px-3 py-2">{entry.username}</td>
                <td className="px-3 py-2">{entry.role}</td>
                <td className="px-3 py-2">{entry.accessType}</td>
                <td className="px-3 py-2">
                  <button className="font-medium text-sky-700 hover:underline" type="button" disabled={saving}
                    onClick={() => edit(entry)}>Edit</button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr><td colSpan={5} className="px-3 py-4 text-slate-500">{loading ? 'Loading users...' : 'No users loaded.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
