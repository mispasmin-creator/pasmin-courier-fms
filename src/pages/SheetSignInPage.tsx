import React, { useState } from 'react';
import { Package } from 'lucide-react';
import { gasSignIn, SheetLoginSession } from '../services/appsScriptService';

export function SheetSignInPage({ configuredUrl, onSignIn }: {
  configuredUrl: string;
  onSignIn: (session: SheetLoginSession) => void;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onSignIn(await gasSignIn(configuredUrl, username.trim(), password));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 flex items-center justify-center">
      <form onSubmit={submit} className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="bg-sky-700 text-white p-2 rounded-md"><Package className="w-5 h-5" /></div>
          <h1 className="text-lg font-bold text-slate-950">Pasmin Courier Sign In</h1>
        </div>
        {!configuredUrl && (
          <p role="alert" className="text-sm text-rose-700">Set VITE_APPSCRIPT_URL in .env to connect the app.</p>
        )}
        <fieldset disabled={busy || !configuredUrl} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            User Name
            <input autoComplete="username" required maxLength={100} value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Password
            <input type="password" autoComplete="current-password" required maxLength={256} value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" />
          </label>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <button type="submit" className="w-full rounded-md bg-sky-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </fieldset>
      </form>
    </main>
  );
}
