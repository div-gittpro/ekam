import React, { useMemo, useState } from 'react';
import { changePassword, sendPasswordReset, updateOwnProfile } from '../services/admin';
import { importLegacyData, readLegacyData, type ImportReport } from '../services/legacyImport';
import { supabase } from '../lib/supabase';
import type { AdminContext } from './AdminApp';
import { MIN_PASSWORD } from './LoginPage';
import { Button, Card, ErrorBanner, Field, Input, PageHeader, useFeedback } from './ui';

export function SettingsPage({ ctx }: { ctx: AdminContext }) {
  return (
    <>
      <PageHeader title="Account" description={`Signed in as ${ctx.session.user.email}`} />
      <div className="grid max-w-3xl gap-5">
        <ProfileCard ctx={ctx} />
        <PasswordCard ctx={ctx} />
        <SessionsCard />
        <LegacyImportCard />
      </div>
    </>
  );
}

function ProfileCard({ ctx }: { ctx: AdminContext }) {
  const { toast } = useFeedback();
  const [name, setName] = useState(ctx.admin.displayName || '');
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await updateOwnProfile(name);
    setBusy(false);
    if (!res.ok) return toast(res.error, 'error');
    toast('Profile updated.');
    ctx.refreshAdmin();
  };
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold mb-3">Profile</h2>
      <form onSubmit={save} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field label="Display name">{(id) => <Input id={id} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        </div>
        <Button type="submit" loading={busy} disabled={name === (ctx.admin.displayName || '')}>Save</Button>
      </form>
      <p className="mt-3 text-xs text-stone-500">Role: {ctx.admin.role === 'owner' ? 'Owner' : 'Editor'}. Roles are changed by an owner on the Administrators page.</p>
    </Card>
  );
}

function PasswordCard({ ctx }: { ctx: AdminContext }) {
  const { toast } = useFeedback();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mailing, setMailing] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (next.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} characters.`);
    if (next !== confirmPw) return setError('New passwords do not match.');
    setBusy(true);
    const res = await changePassword(ctx.session.user.email || '', current, next);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setCurrent('');
    setNext('');
    setConfirmPw('');
    toast('Password changed.');
  };

  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold mb-3">Change password</h2>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3" noValidate>
        {error && <div className="sm:col-span-3"><ErrorBanner message={error} /></div>}
        <Field label="Current password">{(id) => <Input id={id} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}</Field>
        <Field label="New password" hint={`At least ${MIN_PASSWORD} characters.`}>
          {(id, d) => <Input id={id} aria-describedby={d} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}
        </Field>
        <Field label="Confirm new password">{(id) => <Input id={id} type="password" autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />}</Field>
        <div className="sm:col-span-3">
          <Button type="submit" variant="primary" loading={busy} disabled={!current || !next}>Change password</Button>
        </div>
      </form>
      <div className="mt-4 border-t border-stone-100 pt-3 text-sm text-stone-600">
        Do not remember the current password?{' '}
        <button
          type="button"
          disabled={mailing}
          onClick={async () => {
            setMailing(true);
            const res = await sendPasswordReset(ctx.session.user.email || '');
            setMailing(false);
            toast(res.ok ? `A reset link was sent to ${ctx.session.user.email}. Open it once, on this computer.` : res.error, res.ok ? 'success' : 'error');
          }}
          className="font-medium text-burgundy underline underline-offset-2 cursor-pointer disabled:opacity-50"
        >
          Email me a reset link
        </button>
      </div>
    </Card>
  );
}

function SessionsCard() {
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!(await confirm({ title: 'Sign out other devices?', message: 'All other browsers signed in to this account will be signed out.', confirmLabel: 'Sign out others' }))) return;
    setBusy(true);
    const { error } = await supabase!.auth.signOut({ scope: 'others' });
    setBusy(false);
    toast(error ? 'Could not sign out other sessions.' : 'Other sessions signed out.', error ? 'error' : 'success');
  };
  return (
    <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-sm font-semibold">Sessions</h2>
        <p className="text-sm text-stone-500">Use this if you signed in on a shared or lost device.</p>
      </div>
      <Button onClick={run} loading={busy}>Sign out other devices</Button>
    </Card>
  );
}

/**
 * Shown only if this browser still holds data from the previous app version,
 * which kept images, flags and stock state only in localStorage.
 */
function LegacyImportCard() {
  const { toast } = useFeedback();
  const [legacy, setLegacy] = useState(() => readLegacyData());
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState('');
  const images = useMemo(() => legacy.products.filter((p) => typeof p.image === 'string' && p.image.startsWith('data:image/')).length, [legacy]);

  if (!report && legacy.products.length === 0 && legacy.reviews.length === 0) return null;

  const run = async () => {
    setBusy(true);
    setError('');
    const res = await importLegacyData();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setReport(res.data);
    setLegacy(readLegacyData());
    toast(res.data.failures.length ? 'Import finished with some errors.' : 'Local data imported.', res.data.failures.length ? 'error' : 'success');
  };

  return (
    <Card className="border-amber-300 p-5">
      <h2 className="text-sm font-semibold">Data saved only in this browser</h2>
      <p className="mt-1 text-sm text-stone-600">
        The previous version of the admin panel stored photos, bestseller/new-arrival flags, stock status and sub-categories only in this
        browser. This browser holds {legacy.products.length} product record{legacy.products.length === 1 ? '' : 's'} ({images} with photos) and {legacy.reviews.length} review
        {legacy.reviews.length === 1 ? '' : 's'}.
      </p>
      <p className="mt-1 text-sm text-stone-600">
        Importing fills in missing details on existing products (it never overwrites names, prices or descriptions), adds products that are
        missing, uploads photos to storage, and adds the reviews. The local copy is cleared only if everything succeeds.
      </p>
      {error && <div className="mt-3"><ErrorBanner message={error} /></div>}
      {report && (
        <div className="mt-3 rounded-md bg-stone-50 p-3 text-sm text-stone-700">
          <p>
            Updated {report.productsUpdated}, created {report.productsCreated}, photos uploaded {report.imagesUploaded}, reviews added {report.reviewsCreated}, skipped {report.skipped}.
          </p>
          {report.failures.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-red-700">
              {report.failures.map((f) => <li key={f}>{f}</li>)}
            </ul>
          )}
        </div>
      )}
      {(legacy.products.length > 0 || legacy.reviews.length > 0) && (
        <Button className="mt-3" variant="primary" loading={busy} onClick={run}>Import into database</Button>
      )}
    </Card>
  );
}
