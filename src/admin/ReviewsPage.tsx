import React, { useCallback, useEffect, useState } from 'react';
import { Check, Download, EyeOff, MessageSquare, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import type { CustomerReview, ReviewCategory, ReviewStatus } from '../types';
import {
  createReview, deleteReviews, exportAdminReviews, listAdminReviews, setReviewStatus, updateReview,
  type AdminReviewInput, type ReviewSort,
} from '../services/reviews';
import { generateUuid } from '../lib/supabase';
import { formatDate } from '../lib/format';
import { downloadCsv, toCsv } from '../lib/csv';
import { hasErrors, validateReview, type FieldErrors } from '../lib/validation';
import type { AdminContext } from './AdminApp';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, PageHeader, Pagination, Select, Spinner, Textarea, useDebounced, useFeedback, useLatest } from './ui';

const PAGE_SIZE = 20;
const STATUS_TONE: Record<ReviewStatus, 'amber' | 'green' | 'neutral'> = { pending: 'amber', approved: 'green', hidden: 'neutral' };
const STATUS_LABEL: Record<ReviewStatus, string> = { pending: 'Pending', approved: 'Published', hidden: 'Hidden' };
const CATEGORY_LABEL: Record<ReviewCategory, string> = { bridal: 'Bridal', connoisseur: 'Silk lovers', international: 'International' };

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`w-3.5 h-3.5 ${i <= n ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} aria-hidden />
      ))}
    </span>
  );
}

export function ReviewsPage({ ctx: _ctx }: { ctx: AdminContext }) {
  const { toast, confirm } = useFeedback();
  const isCurrent = useLatest();
  const [status, setStatus] = useState<ReviewStatus | 'all'>('pending');
  const [rating, setRating] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const [sort, setSort] = useState<ReviewSort>('created_desc');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<CustomerReview[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<CustomerReview | 'new' | null>(null);

  const load = useCallback(async () => {
    const stillCurrent = isCurrent();
    setError('');
    const res = await listAdminReviews({ page, pageSize: PAGE_SIZE, status, rating, search: debounced, sort });
    if (!stillCurrent()) return;
    if (!res.ok) {
      setError(res.error);
      setRows([]);
      return;
    }
    if (res.data.rows.length === 0 && page > 1 && res.data.total > 0) {
      setPage(Math.ceil(res.data.total / PAGE_SIZE));
      return;
    }
    setRows(res.data.rows);
    setTotal(res.data.total);
  }, [page, status, rating, debounced, sort, isCurrent]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [status, rating, debounced, sort]);

  const ids = [...selected];
  const allOnPage = !!rows && rows.length > 0 && rows.every((r) => selected.has(r.id));

  const changeStatus = async (targetIds: string[], next: ReviewStatus) => {
    setBusy(true);
    const res = await setReviewStatus(targetIds, next);
    setBusy(false);
    if (!res.ok) return toast(res.error, 'error');
    toast(`${res.data} review${res.data === 1 ? '' : 's'} ${next === 'approved' ? 'published' : next === 'hidden' ? 'hidden' : 'set to pending'}.`);
    setSelected(new Set());
    load();
  };

  const remove = async (targetIds: string[]) => {
    const ok = await confirm({
      title: targetIds.length === 1 ? 'Delete review?' : `Delete ${targetIds.length} reviews?`,
      message: 'Deleted reviews cannot be recovered. To take a review off the store but keep it, hide it instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    const res = await deleteReviews(targetIds);
    setBusy(false);
    if (!res.ok) return toast(res.error, 'error');
    toast(`${res.data} review${res.data === 1 ? '' : 's'} deleted.`);
    setSelected(new Set());
    load();
  };

  const exportCsv = async () => {
    setBusy(true);
    const res = await exportAdminReviews({ status, rating, search: debounced, sort });
    setBusy(false);
    if (!res.ok) return toast(res.error, 'error');
    downloadCsv(
      `reviews-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(res.data, [
        { header: 'ID', value: (r) => r.id },
        { header: 'Status', value: (r) => r.status },
        { header: 'Name', value: (r) => r.name },
        { header: 'Location', value: (r) => r.location },
        { header: 'Product', value: (r) => r.product },
        { header: 'Rating', value: (r) => r.rating },
        { header: 'Category', value: (r) => r.category },
        { header: 'Review', value: (r) => r.quote },
        { header: 'Reply', value: (r) => r.curatorReply },
        { header: 'Submitted', value: (r) => r.createdAt },
      ]),
    );
    toast(`Exported ${res.data.length} reviews.`);
  };

  return (
    <>
      <PageHeader
        title="Reviews"
        description="Reviews submitted on the store appear here as pending until you publish them."
        actions={
          <>
            <Button onClick={exportCsv} disabled={busy} icon={<Download className="w-4 h-4" />}>Export CSV</Button>
            <Button variant="primary" onClick={() => setEditing('new')} icon={<Plus className="w-4 h-4" />}>Add review</Button>
          </>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3">
          <div className="inline-flex max-w-full overflow-x-auto scrollbar-none rounded-md border border-stone-300 p-0.5 text-sm" role="tablist">
            {(['pending', 'approved', 'hidden', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={status === s}
                onClick={() => setStatus(s)}
                className={`rounded px-3 py-1.5 sm:py-1 cursor-pointer ${status === s ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'}`}
              >
                {s === 'all' ? 'All' : STATUS_LABEL[s]}
              </button>
            ))}
          </div>
          <div className="relative min-w-0 basis-full sm:basis-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden />
            <Input aria-label="Search reviews" placeholder="Search name, text, product, location" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
          </div>
          <Select aria-label="Rating" value={String(rating)} onChange={(e) => setRating(e.target.value === 'all' ? 'all' : Number(e.target.value))} className="w-[calc(50%-0.25rem)] sm:w-auto">
            <option value="all">Any rating</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
          </Select>
          <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as ReviewSort)} className="w-[calc(50%-0.25rem)] sm:w-auto">
            <option value="created_desc">Newest first</option>
            <option value="created_asc">Oldest first</option>
            <option value="rating_desc">Highest rating</option>
            <option value="rating_asc">Lowest rating</option>
          </Select>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 bg-stone-50 px-3 py-2 text-sm">
            <span className="mr-1 font-medium">{selected.size} selected</span>
            <Button size="sm" disabled={busy} onClick={() => changeStatus(ids, 'approved')} icon={<Check className="w-3.5 h-3.5" />}>Publish</Button>
            <Button size="sm" disabled={busy} onClick={() => changeStatus(ids, 'hidden')} icon={<EyeOff className="w-3.5 h-3.5" />}>Hide</Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => remove(ids)} icon={<Trash2 className="w-3.5 h-3.5" />}>Delete</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
          </div>
        )}

        {error && <div className="p-3"><ErrorBanner message={error} onRetry={load} /></div>}

        {rows === null ? (
          <Spinner />
        ) : rows.length === 0 && !error ? (
          <EmptyState icon={<MessageSquare className="w-5 h-5" />} title={status === 'pending' && !debounced ? 'No reviews waiting for moderation' : 'No reviews match these filters'} />
        ) : (
          <>
            <div className="flex items-center gap-2 border-b border-stone-100 px-3 py-2 text-xs text-stone-500">
              <input
                type="checkbox"
                aria-label="Select all on this page"
                checked={allOnPage}
                onChange={() => setSelected(allOnPage ? new Set() : new Set(rows.map((r) => r.id)))}
                className="cursor-pointer"
              />
              Select page
            </div>
            <ul className="divide-y divide-stone-100">
              {rows.map((r) => (
                <li key={r.id} className={`flex flex-wrap sm:flex-nowrap gap-3 px-3 py-3 ${selected.has(r.id) ? 'bg-stone-50' : ''}`}>
                  <input
                    type="checkbox"
                    aria-label={`Select review by ${r.name}`}
                    checked={selected.has(r.id)}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        if (n.has(r.id)) n.delete(r.id);
                        else n.add(r.id);
                        return n;
                      })
                    }
                    className="mt-1 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium text-stone-900">{r.name}</span>
                      {r.location && <span className="text-stone-500">{r.location}</span>}
                      <Stars n={r.rating} />
                      <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                      <span className="text-xs text-stone-500">{CATEGORY_LABEL[r.category]}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-stone-700">{r.quote}</p>
                    {r.curatorReply && <p className="mt-1.5 border-l-2 border-stone-200 pl-2 text-stone-500">Reply: {r.curatorReply}</p>}
                    <p className="mt-1 text-xs text-stone-500">{[r.product, formatDate(r.createdAt)].filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className="flex w-full shrink-0 items-start gap-1 pl-7 sm:w-auto sm:pl-0">
                    {r.status !== 'approved' && <Button size="sm" disabled={busy} onClick={() => changeStatus([r.id], 'approved')}>Publish</Button>}
                    {r.status === 'approved' && <Button size="sm" disabled={busy} onClick={() => changeStatus([r.id], 'hidden')}>Hide</Button>}
                    <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label={`Edit review by ${r.name}`} icon={<Pencil className="w-3.5 h-3.5" />} />
                    <Button size="sm" variant="ghost" onClick={() => remove([r.id])} aria-label={`Delete review by ${r.name}`} icon={<Trash2 className="w-3.5 h-3.5 text-red-600" />} />
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
          </>
        )}
      </Card>

      {editing && (
        <ReviewForm
          review={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            toast(m);
            load();
          }}
        />
      )}
    </>
  );
}

function ReviewForm({ review, onClose, onSaved }: { review: CustomerReview | null; onClose: () => void; onSaved: (m: string) => void }) {
  const [id] = useState(() => review?.id ?? generateUuid());
  const [form, setForm] = useState<AdminReviewInput>({
    name: review?.name ?? '',
    location: review?.location ?? '',
    quote: review?.quote ?? '',
    rating: review?.rating ?? 5,
    category: review?.category ?? 'connoisseur',
    productName: review?.product ?? '',
    productId: review?.productId ?? null,
    badge: review?.badge ?? '',
    status: review?.status ?? 'approved',
    curatorReply: review?.curatorReply ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof AdminReviewInput>(k: K, v: AdminReviewInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const errs = validateReview(form);
    setErrors(errs);
    if (hasErrors(errs)) return;
    setSaving(true);
    const res = review ? await updateReview(id, form, review.updatedAt) : await createReview(id, form);
    setSaving(false);
    if (!res.ok) return setFormError(res.error);
    onSaved(review ? 'Review saved.' : 'Review added.');
    onClose();
  };

  return (
    <Modal
      title={review ? 'Edit review' : 'Add review'}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" type="submit" form="review-form" loading={saving}>Save</Button>
        </>
      }
    >
      <form id="review-form" onSubmit={submit} className="space-y-4" noValidate>
        {formError && <ErrorBanner message={formError} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name" required error={errors.name}>
            {(fid) => <Input id={fid} invalid={!!errors.name} maxLength={80} value={form.name} onChange={(e) => set('name', e.target.value)} />}
          </Field>
          <Field label="Location" error={errors.location}>
            {(fid) => <Input id={fid} maxLength={80} value={form.location} onChange={(e) => set('location', e.target.value)} />}
          </Field>
          <Field label="Product">
            {(fid) => <Input id={fid} maxLength={200} value={form.productName} onChange={(e) => set('productName', e.target.value)} />}
          </Field>
          <Field label="Badge" hint="e.g. Verified buyer">
            {(fid, d) => <Input id={fid} aria-describedby={d} maxLength={40} value={form.badge} onChange={(e) => set('badge', e.target.value)} />}
          </Field>
          <Field label="Rating" required error={errors.rating}>
            {(fid) => (
              <Select id={fid} value={form.rating} onChange={(e) => set('rating', Number(e.target.value))}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Category">
            {(fid) => (
              <Select id={fid} value={form.category} onChange={(e) => set('category', e.target.value as ReviewCategory)}>
                {(Object.keys(CATEGORY_LABEL) as ReviewCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Status">
            {(fid) => (
              <Select id={fid} value={form.status} onChange={(e) => set('status', e.target.value as ReviewStatus)}>
                <option value="pending">Pending</option>
                <option value="approved">Published</option>
                <option value="hidden">Hidden</option>
              </Select>
            )}
          </Field>
        </div>
        <Field label="Review" required error={errors.quote}>
          {(fid) => <Textarea id={fid} invalid={!!errors.quote} rows={4} maxLength={2000} value={form.quote} onChange={(e) => set('quote', e.target.value)} />}
        </Field>
        <Field label="Store reply" hint="Optional. Shown under the review on the store." error={errors.curatorReply}>
          {(fid, d) => <Textarea id={fid} aria-describedby={d} rows={2} maxLength={2000} value={form.curatorReply} onChange={(e) => set('curatorReply', e.target.value)} />}
        </Field>
      </form>
    </Modal>
  );
}
