import React, { useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowLeft, Lock } from 'lucide-react';
import { changePassword, sendPasswordReset, signIn } from '../services/admin';
import { Button, ErrorBanner, Field, Input } from './ui';

export const MIN_PASSWORD = 10;

function Shell({ title, subtitle, children, onExit }: { title: string; subtitle: string; children: React.ReactNode; onExit?: () => void }) {
  return (
    <div className="min-h-screen bg-stone-50 font-sans flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <p className="font-serif text-2xl tracking-[0.35em] text-stone-900">EKAM</p>
          <h1 className="mt-3 text-lg font-semibold text-stone-900">{title}</h1>
          <p className="text-sm text-stone-500">{subtitle}</p>
        </div>
        <div className="rounded-lg border border-stone-200 bg-white p-6 shadow-sm">{children}</div>
        {onExit && (
          <button type="button" onClick={onExit} className="mt-5 inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-stone-900 cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> Back to store
          </button>
        )}
      </div>
    </div>
  );
}

export function LoginPage({ onExit, linkError }: { onExit: () => void; linkError?: string }) {
  // A dead reset link opens the reset form straight away so a fresh one can be requested.
  const [mode, setMode] = useState<'login' | 'reset'>(linkError ? 'reset' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(linkError ?? '');
  const [notice, setNotice] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    if (mode === 'login') {
      const res = await signIn(email, password);
      // On success the auth listener in AdminApp takes over.
      if (!res.ok) setError(res.error);
      setPassword('');
    } else {
      const res = await sendPasswordReset(email);
      if (res.ok) setNotice('If an account exists for this email, a reset link has been sent.');
      else setError(res.error);
    }
    setBusy(false);
  };

  return (
    <Shell title={mode === 'login' ? 'Sign in to Admin' : 'Reset password'} subtitle="Store administration" onExit={onExit}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <ErrorBanner message={error} />}
        {notice && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
        <Field label="Email" required>
          {(id) => <Input id={id} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        {mode === 'login' && (
          <Field label="Password" required>
            {(id) => <Input id={id} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
        )}
        <Button type="submit" variant="primary" className="w-full" loading={busy} disabled={!email || (mode === 'login' && !password)} icon={<Lock className="w-4 h-4" />}>
          {mode === 'login' ? 'Sign in' : 'Send reset link'}
        </Button>
        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'reset' : 'login');
            setError('');
            setNotice('');
          }}
          className="block w-full text-center text-sm text-stone-600 hover:text-stone-900 cursor-pointer"
        >
          {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
        </button>
      </form>
    </Shell>
  );
}

/** Shown when a reset link is opened. Nothing is consumed until the person presses Continue. */
export function ConfirmResetPage({ onConfirm, onCancel }: { onConfirm: () => Promise<void>; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Shell title="Reset your password" subtitle="Store administration">
      <div className="space-y-4">
        <p className="text-sm text-stone-600">You asked to reset your admin password. Continue to choose a new one.</p>
        <Button
          variant="primary"
          className="w-full"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          Continue
        </Button>
        <button type="button" onClick={onCancel} disabled={busy} className="block w-full text-center text-sm text-stone-600 hover:text-stone-900 cursor-pointer">
          Cancel
        </button>
      </div>
    </Shell>
  );
}

export function SetNewPasswordPage({ session, onDone, onCancel }: { session: Session; onDone: () => void; onCancel?: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} characters.`);
    if (pw !== pw2) return setError('Passwords do not match.');
    setBusy(true);
    const res = await changePassword(session.user.email || '', null, pw);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onDone();
  };

  return (
    <Shell title="Choose a new password" subtitle={session.user.email || ''}>
      <form onSubmit={submit} className="space-y-4">
        {error && <ErrorBanner message={error} />}
        <Field label="New password" required hint={`At least ${MIN_PASSWORD} characters.`}>
          {(id, d) => <Input id={id} aria-describedby={d} type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />}
        </Field>
        <Field label="Confirm new password" required>
          {(id) => <Input id={id} type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />}
        </Field>
        <Button type="submit" variant="primary" className="w-full" loading={busy}>Save password</Button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={busy} className="block w-full text-center text-sm text-stone-600 hover:text-stone-900 cursor-pointer">
            Cancel and sign out
          </button>
        )}
      </form>
    </Shell>
  );
}
