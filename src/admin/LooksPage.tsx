import React, { useCallback, useEffect, useState } from 'react';
import { Check, MessageCircle, RotateCcw, Shirt, Trash2 } from 'lucide-react';
import { deleteLookRequest, listLookRequests, lookOptionLabel, setLookStatus, whatsappUrl, type LookRequest } from '../services/looks';
import { formatDateTime, formatRelative } from '../lib/format';
import type { AdminContext } from './AdminApp';
import { Badge, Button, Card, EmptyState, ErrorBanner, PageHeader, Spinner, useFeedback } from './ui';

type Tab = 'new' | 'done' | 'all';

export function LooksPage({ ctx: _ctx }: { ctx: AdminContext }) {
  const { confirm, toast } = useFeedback();
  const [rows, setRows] = useState<LookRequest[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('new');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError('');
    const res = await listLookRequests();
    if (res.ok) setRows(res.data);
    else {
      setError(res.error);
      setRows((r) => r ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const newCount = rows?.filter((r) => r.status === 'new').length ?? 0;
  const visible = (rows ?? []).filter((r) => tab === 'all' || r.status === tab);

  const toggleDone = async (r: LookRequest) => {
    setBusyId(r.id);
    const res = await setLookStatus(r.id, r.status === 'new' ? 'done' : 'new');
    setBusyId(null);
    if (!res.ok) return toast(res.error, 'error');
    setRows((cur) => cur?.map((x) => (x.id === r.id ? { ...x, status: r.status === 'new' ? 'done' : 'new' } : x)) ?? cur);
  };

  const remove = async (r: LookRequest) => {
    const ok = await confirm({
      title: 'Delete this request?',
      message: `The request from ${r.name} will be removed permanently.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    setBusyId(r.id);
    const res = await deleteLookRequest(r.id);
    setBusyId(null);
    if (!res.ok) return toast(res.error, 'error');
    setRows((cur) => cur?.filter((x) => x.id !== r.id) ?? cur);
    toast('Request deleted.');
  };

  const reply = (r: LookRequest) =>
    whatsappUrl(r.phone, `Hello ${r.name.split(' ')[0]}, this is EKAM. Thank you for asking us to help complete your look with the ${r.productName}.`);

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'new', label: `New${newCount ? ` (${newCount})` : ''}` },
    { id: 'done', label: 'Done' },
    { id: 'all', label: 'All' },
  ];

  return (
    <>
      <PageHeader
        title="Look requests"
        description="Customers who asked for help completing a look from a saree page."
        actions={<Button size="sm" onClick={load}>Refresh</Button>}
      />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3">
          <div className="inline-flex max-w-full overflow-x-auto rounded-md border border-stone-300 p-0.5 text-sm scrollbar-none" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`rounded px-3 py-1.5 sm:py-1 cursor-pointer whitespace-nowrap ${tab === t.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="p-3"><ErrorBanner message={error} onRetry={load} /></div>}

        {rows === null ? (
          <Spinner />
        ) : visible.length === 0 && !error ? (
          <EmptyState
            icon={<Shirt className="w-5 h-5" />}
            title={tab === 'new' ? 'No new requests' : 'Nothing here'}
            description="Requests appear when a customer submits the form under a saree."
          />
        ) : (
          <ul className="divide-y divide-stone-100">
            {visible.map((r) => (
              <li key={r.id} className="px-3 py-4 text-sm sm:px-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium text-stone-900">{r.name}</span>
                      <Badge tone={r.status === 'new' ? 'amber' : 'green'}>{r.status === 'new' ? 'New' : 'Done'}</Badge>
                      <span className="text-xs text-stone-500" title={formatDateTime(r.createdAt)}>{formatRelative(r.createdAt)}</span>
                    </div>
                    <p className="text-stone-700">
                      Saree: <span className="font-medium capitalize">{r.productName}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {r.items.map((i) => (
                        <span key={i} className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs text-stone-700">{lookOptionLabel(i)}</span>
                      ))}
                    </div>
                    <p className="text-stone-600">
                      <a href={`tel:${r.phone}`} className="underline underline-offset-2">{r.phone}</a>
                      {r.email && <> &middot; <a href={`mailto:${r.email}`} className="underline underline-offset-2">{r.email}</a></>}
                    </p>
                    {r.note && <p className="whitespace-pre-line border-l-2 border-stone-200 pl-2 text-stone-500">{r.note}</p>}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <a
                      href={reply(r)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 text-xs font-medium text-stone-800 hover:bg-stone-50 sm:h-8 sm:px-2.5"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                    <Button
                      size="sm"
                      loading={busyId === r.id}
                      onClick={() => toggleDone(r)}
                      icon={r.status === 'new' ? <Check className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                    >
                      {r.status === 'new' ? 'Mark done' : 'Reopen'}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busyId === r.id} onClick={() => remove(r)} aria-label={`Delete request from ${r.name}`} icon={<Trash2 className="w-3.5 h-3.5 text-red-600" />} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
