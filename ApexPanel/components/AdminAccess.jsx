import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Brand } from '../../frontend/src/components/SiteLayout';
import { request, useSite } from '../../frontend/src/data/site';

export default function AdminAccess() {
  const { offline } = useSite();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function login(event) {
    event.preventDefault();
    if (offline) {
      window.location.reload();
      return;
    }
    setBusy(true);
    try {
      const { email, password } = event.currentTarget.elements;
      await request('login', 'POST', { email: email.value.trim(), password: password.value });
      window.location.reload();
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  }
  return <main className="grid min-h-dvh place-items-center bg-theme-accent-soft p-5">
    <form onSubmit={login} className="admin-card w-full max-w-md space-y-5">
      <Brand />
      <h1 className="text-2xl font-bold">ApexPanel sign in</h1>
      {offline
        ? <p role="status" className="text-sm leading-relaxed text-slate-600">The sign-in service is unavailable. Start the Node.js app in Hostinger, then retry the connection.</p>
        : <>
          <label>Email<input type="email" className="admin-field" required name="email" autoComplete="username" /></label>
          <label>Password<input type="password" className="admin-field" required name="password" autoComplete="current-password" /></label>
        </>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex items-center justify-between">
        <button disabled={busy} className="admin-primary">{offline ? 'Retry connection' : 'Sign in'}</button>
        <Link to="/" className="text-sm font-semibold">Back to website</Link>
      </div>
    </form>
  </main>;
}
