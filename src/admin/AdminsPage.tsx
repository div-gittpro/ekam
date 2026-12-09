import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import type { AdminRole, AdminUser } from '../types';
import { grantAdmin, listAdmins, updateAdmin } from '../services/admin';
import { formatDate, formatRelative } from '../lib/format';
import type { AdminContext } from './AdminApp';
import { Badge, Button, Card, ErrorBanner, Field, Input, Modal, PageHeader, Select, Spinner, useFeedback } from './ui';

export function AdminsPage({ ctx }: { ctx: AdminContext }) {
  const { toast, confirm } = useFeedback();
  const [rows, setRows] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setError('');
    const res = await listAdmins();
    if (res.ok) setRows(res.data);
    else {
      setError(res.error);
      setRows([]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const apply = async (a: AdminUser, role: AdminRole, isActive: boolean) => {
    if (!isActive || (a.role === 'owner' && role !== 'owner')) {
      const ok = await confirm({
        title: isActive ? 'Change role?' : 'Deactivate administrator?',
        message: isActive
          ? `${a.email} will lose owner permissions (managing administrators).`
          : `${a.email} will immediately lose access to the admin panel. You can reactivate them later.`,
        confirmLabel: isActive ? 'Change role' : 'Deactivate',
        danger: true,
      });
      if (!ok) return;
    }
    setBusyId(a.userId);
    const res = await updateAdmin(a.userId, role, isActive);
    setBusyId(null);
    if (!res.ok) return toast(res.error, 'error');
    toast('Administrator updated.');
    load();
  };

  return (
    <>
      <PageHeader
        title="Administrators"
        description="Owners manage administrators. Editors manage products and reviews."
        actions={<Button variant="primary" onClick={() => setAdding(true)} icon={<UserPlus className="w-4 h-4" />}>Add administrator</Button>}
      />
      {error && <div className="mb-3"><ErrorBanner message={error} onRetry={load} /></div>}
      <Card>
        {rows === null ? (
          <Spinner />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs font-medium text-stone-500">
                <tr>
                  <th className="px-4 py-2.5">Administrator</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="hidden md:table-cell px-4 py-2.5">Last sign-in</th>
                  <th className="hidden lg:table-cell px-4 py-2.5">Added</th>
                  <th className="px-4 py-2.5 text-right"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((a) => {
                  const self = a.userId === ctx.admin.userId;
                  return (
                    <tr key={a.userId}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium">{a.displayName || a.email}{self && <span className="ml-1 text-xs text-stone-500">(you)</span>}</p>
                        {a.displayName && <p className="text-xs text-stone-500">{a.email}</p>}
                      </td>
                      <td className="px-4 py-2.5">
                        <Select
                          aria-label={`Role for ${a.email}`}
                          value={a.role}
                          disabled={self || busyId === a.userId || !a.isActive}
                          onChange={(e) => apply(a, e.target.value as AdminRole, a.isActive)}
                          className="w-28"
                        >
                          <option value="owner">Owner</option>
                          <option value="editor">Editor</option>
                        </Select>
                      </td>
                      <td className="px-4 py-2.5">{a.isActive ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>}</td>
                      <td className="hidden md:table-cell px-4 py-2.5 text-stone-600">{a.lastSignInAt ? formatRelative(a.lastSignInAt) : 'Never'}</td>
                      <td className="hidden lg:table-cell px-4 py-2.5 text-stone-600">{formatDate(a.createdAt)}</td>
                      <td className="px-4 py-2.5 text-right">
                        {!self && (
                          <Button size="sm" variant={a.isActive ? 'danger' : 'secondary'} loading={busyId === a.userId} onClick={() => apply(a, a.role, !a.isActive)}>
                            {a.isActive ? 'Deactivate' : 'Reactivate'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {adding && <AddAdminModal onClose={() => setAdding(false)} onAdded={() => { toast('Administrator added.'); load(); }} />}
    </>
  );
}

function AddAdminModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<AdminRole>('editor');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address.');
    setBusy(true);
    const res = await grantAdmin(email, role, name);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onAdded();
    onClose();
  };

  return (
    <Modal
      title="Add administrator"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="add-admin" loading={busy}>Add</Button>
        </>
      }
    >
      <form id="add-admin" onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-stone-600">
          The person must already have a login. Create it in Supabase Dashboard → Authentication → Users, then add the email here.
        </p>
        {error && <ErrorBanner message={error} />}
        <Field label="Email" required>{(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Display name">{(id) => <Input id={id} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Role">
          {(id) => (
            <Select id={id} value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
              <option value="editor">Editor: products and reviews</option>
              <option value="owner">Owner: also manages administrators</option>
            </Select>
          )}
        </Field>
      </form>
    </Modal>
  );
}
