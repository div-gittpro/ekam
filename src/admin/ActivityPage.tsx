import React, { useCallback, useEffect, useState } from 'react';
import { Activity, ChevronDown, ChevronRight } from 'lucide-react';
import type { AuditEntry } from '../types';
import { listAudit } from '../services/admin';
import { formatDateTime } from '../lib/format';
import type { AdminContext } from './AdminApp';
import { actorLabel, describeAudit } from './auditText';
import { Badge, Card, EmptyState, ErrorBanner, PageHeader, Pagination, Select, Spinner, useLatest } from './ui';

const PAGE_SIZE = 25;
const ACTION_TONE = { INSERT: 'green', UPDATE: 'blue', DELETE: 'red' } as const;

export function ActivityPage({ ctx: _ctx }: { ctx: AdminContext }) {
  const isCurrent = useLatest();
  const [entity, setEntity] = useState('all');
  const [action, setAction] = useState<AuditEntry['action'] | 'all'>('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(async () => {
    const stillCurrent = isCurrent();
    setError('');
    const res = await listAudit({ page, pageSize: PAGE_SIZE, entity, action });
    if (!stillCurrent()) return;
    if (!res.ok) {
      setError(res.error);
      setRows([]);
      return;
    }
    setRows(res.data.rows);
    setTotal(res.data.total);
  }, [page, entity, action, isCurrent]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => setPage(1), [entity, action]);

  return (
    <>
      <PageHeader title="Activity log" description="Every change to products, images, reviews and administrators, recorded by the database." />
      <Card>
        <div className="flex flex-wrap gap-2 border-b border-stone-200 p-3">
          <Select aria-label="Record type" value={entity} onChange={(e) => setEntity(e.target.value)} className="w-[calc(50%-0.25rem)] sm:w-auto">
            <option value="all">All records</option>
            <option value="products">Products</option>
            <option value="product_images">Product images</option>
            <option value="reviews">Reviews</option>
            <option value="admin_users">Administrators</option>
          </Select>
          <Select aria-label="Action" value={action} onChange={(e) => setAction(e.target.value as AuditEntry['action'] | 'all')} className="w-[calc(50%-0.25rem)] sm:w-auto">
            <option value="all">All actions</option>
            <option value="INSERT">Created</option>
            <option value="UPDATE">Updated</option>
            <option value="DELETE">Deleted</option>
          </Select>
        </div>
        {error && <div className="p-3"><ErrorBanner message={error} onRetry={load} /></div>}
        {rows === null ? (
          <Spinner />
        ) : rows.length === 0 && !error ? (
          <EmptyState icon={<Activity className="w-5 h-5" />} title="No activity recorded" />
        ) : (
          <>
            <ul className="divide-y divide-stone-100">
              {rows.map((r) => (
                <li key={r.id} className="px-3 py-2.5 text-sm">
                  <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full items-start gap-2 text-left cursor-pointer" aria-expanded={open === r.id}>
                    {open === r.id ? <ChevronDown className="mt-0.5 w-4 h-4 text-stone-400" /> : <ChevronRight className="mt-0.5 w-4 h-4 text-stone-400" />}
                    <span className="min-w-0 flex-1 break-words">
                      <span className="text-stone-900">{describeAudit(r)}</span>
                      <span className="block text-xs text-stone-500">{actorLabel(r)} · {formatDateTime(r.occurredAt)}</span>
                    </span>
                    <Badge tone={ACTION_TONE[r.action]}>{r.action.toLowerCase()}</Badge>
                  </button>
                  {open === r.id && (
                    <pre className="mt-2 ml-6 max-h-64 overflow-auto rounded bg-stone-50 p-2 text-xs text-stone-700">{JSON.stringify(r.changes, null, 2)}</pre>
                  )}
                </li>
              ))}
            </ul>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
