import type { CustomerReview, Result, ReviewCategory, ReviewStatus } from '../types';
import { fail, generateUuid, requireClient } from '../lib/supabase';
import { formatMonthYear, initials } from '../lib/format';
import { sanitizeSearch, type ReviewInput } from '../lib/validation';

/* eslint-disable @typescript-eslint/no-explicit-any */
export function mapReviewRow(row: any): CustomerReview {
  const name = row.customer_name || row.name || 'Customer';
  const status: ReviewStatus =
    row.status === 'approved' || row.status === 'hidden' || row.status === 'pending'
      ? row.status
      : row.is_approved
        ? 'approved'
        : 'pending';
  return {
    id: row.id,
    name,
    location: row.location || '',
    productId: row.product_id ?? null,
    product: row.product_name || '',
    date: formatMonthYear(row.created_at),
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
    rating: Math.min(5, Math.max(1, Number(row.rating) || 5)),
    badge: row.badge || '',
    category: (['bridal', 'connoisseur', 'international'].includes(row.category) ? row.category : 'connoisseur') as ReviewCategory,
    quote: row.quote || '',
    avatarInitials: initials(name),
    status,
    curatorReply: row.curator_reply || undefined,
  };
}

/** Approved reviews only (RLS enforces this for anonymous visitors too). */
export async function fetchApprovedReviews(): Promise<Result<CustomerReview[]>> {
  try {
    const { data, error } = await requireClient()
      .from('reviews')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      // Before the migration the reviews table has no status/quote columns: show none.
      if (error.code === '42703') return { ok: true, data: [] };
      return fail(error, 'Could not load reviews.');
    }
    return { ok: true, data: (data || []).map(mapReviewRow).filter((r) => r.quote) };
  } catch (err) {
    return fail(err, 'Could not load reviews.');
  }
}

export interface PublicReviewInput extends ReviewInput {
  productId?: string | null;
  productName?: string;
}

/**
 * Storefront submission. Always stored as 'pending' until an admin approves it.
 * Uses return=minimal because anonymous users cannot read pending rows back.
 */
export async function submitPublicReview(input: PublicReviewInput): Promise<Result<null>> {
  try {
    const { error } = await requireClient().from('reviews').insert({
      id: generateUuid(),
      customer_name: input.name.trim(),
      location: input.location.trim() || null,
      quote: input.quote.trim(),
      rating: input.rating,
      category: input.category,
      product_id: input.productId || null,
      product_name: input.productName?.trim() || null,
      status: 'pending',
    });
    if (error) return fail(error, 'Your review could not be submitted. Please try again.');
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Your review could not be submitted. Please try again.');
  }
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export type ReviewSort = 'created_desc' | 'created_asc' | 'rating_desc' | 'rating_asc';

export interface ReviewQuery {
  page: number;
  pageSize: number;
  status?: ReviewStatus | 'all';
  rating?: number | 'all';
  search?: string;
  sort?: ReviewSort;
}

function buildReviewQuery(q: Omit<ReviewQuery, 'page' | 'pageSize'>, withCount: boolean) {
  let query = requireClient().from('reviews').select('*', withCount ? { count: 'exact' } : undefined);
  if (q.status && q.status !== 'all') query = query.eq('status', q.status);
  if (q.rating && q.rating !== 'all') query = query.eq('rating', q.rating);
  const term = q.search ? sanitizeSearch(q.search) : '';
  if (term) query = query.or(`customer_name.ilike.%${term}%,quote.ilike.%${term}%,product_name.ilike.%${term}%,location.ilike.%${term}%`);
  const sort = q.sort || 'created_desc';
  const [column, dir] = sort.startsWith('rating') ? ['rating', sort.endsWith('asc')] : ['created_at', sort.endsWith('asc')];
  return query.order(column as string, { ascending: dir as boolean }).order('id', { ascending: true });
}

export async function listAdminReviews(q: ReviewQuery): Promise<Result<{ rows: CustomerReview[]; total: number }>> {
  try {
    const from = (q.page - 1) * q.pageSize;
    const { data, error, count } = await buildReviewQuery(q, true).range(from, from + q.pageSize - 1);
    if (error) return fail(error, 'Could not load reviews.');
    return { ok: true, data: { rows: (data || []).map(mapReviewRow), total: count ?? 0 } };
  } catch (err) {
    return fail(err, 'Could not load reviews.');
  }
}

export async function exportAdminReviews(q: Omit<ReviewQuery, 'page' | 'pageSize'>): Promise<Result<CustomerReview[]>> {
  try {
    const all: CustomerReview[] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await buildReviewQuery(q, false).range(from, from + 999);
      if (error) return fail(error, 'Export failed.');
      all.push(...(data || []).map(mapReviewRow));
      if (!data || data.length < 1000) break;
    }
    return { ok: true, data: all };
  } catch (err) {
    return fail(err, 'Export failed.');
  }
}

export interface AdminReviewInput extends ReviewInput {
  productId?: string | null;
  productName?: string;
  badge?: string;
  status: ReviewStatus;
}

function toReviewRow(input: AdminReviewInput) {
  return {
    customer_name: input.name.trim(),
    location: input.location.trim() || null,
    quote: input.quote.trim(),
    rating: input.rating,
    category: input.category,
    product_id: input.productId || null,
    product_name: input.productName?.trim() || null,
    badge: input.badge?.trim() || null,
    status: input.status,
    curator_reply: input.curatorReply?.trim() || null,
  };
}

/** Admin-only screens: append the database's own message so a failed save can be diagnosed. */
function failWithDetail<T>(err: { message?: string; code?: string }, fallback: string): Result<T> {
  const base = fail<T>(err, fallback);
  if (base.ok || !err.message) return base;
  return { ...base, error: `${base.error} (${err.code ? `${err.code}: ` : ''}${err.message})` };
}

export async function createReview(id: string, input: AdminReviewInput): Promise<Result<CustomerReview>> {
  try {
    const { data, error } = await requireClient().from('reviews').insert({ id, ...toReviewRow(input) }).select().single();
    if (error) {
      if (error.code === '23505') return { ok: false, error: 'This review was already saved.', code: '23505' };
      return failWithDetail(error, 'Could not save review.');
    }
    return { ok: true, data: mapReviewRow(data) };
  } catch (err) {
    return fail(err, 'Could not save review.');
  }
}

export async function updateReview(id: string, input: AdminReviewInput, expectedUpdatedAt?: string): Promise<Result<CustomerReview>> {
  try {
    let query = requireClient().from('reviews').update(toReviewRow(input)).eq('id', id);
    if (expectedUpdatedAt) query = query.eq('updated_at', expectedUpdatedAt);
    const { data, error } = await query.select();
    if (error) return failWithDetail(error, 'Could not save review.');
    if (!data || data.length === 0) {
      return { ok: false, code: 'CONFLICT', error: 'This review was changed or deleted by someone else. Reopen it to see the latest version.' };
    }
    return { ok: true, data: mapReviewRow(data[0]) };
  } catch (err) {
    return fail(err, 'Could not save review.');
  }
}

export async function setReviewStatus(ids: string[], status: ReviewStatus): Promise<Result<number>> {
  if (!ids.length) return { ok: true, data: 0 };
  try {
    const { data, error } = await requireClient().from('reviews').update({ status }).in('id', ids).select('id');
    if (error) return fail(error, 'Update failed.');
    return { ok: true, data: data?.length ?? 0 };
  } catch (err) {
    return fail(err, 'Update failed.');
  }
}

export async function deleteReviews(ids: string[]): Promise<Result<number>> {
  if (!ids.length) return { ok: true, data: 0 };
  try {
    const { data, error } = await requireClient().from('reviews').delete().in('id', ids).select('id');
    if (error) return fail(error, 'Delete failed.');
    return { ok: true, data: data?.length ?? 0 };
  } catch (err) {
    return fail(err, 'Delete failed.');
  }
}
