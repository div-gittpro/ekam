import type { Product, ProductCategory, ProductImage, Result, StockStatus } from '../types';
import { fail, requireClient, PRODUCT_IMAGE_BUCKET } from '../lib/supabase';
import { formatINR } from '../lib/format';
import { sanitizeSearch, type ProductInput } from '../lib/validation';
import { cleanCollectionSlugs } from '../lib/collections';

const TAG_CLASS = 'bg-burgundy text-[#FAF4ED] border-gold/40';
const PRODUCT_SELECT = '*, product_images(*)';

/* eslint-disable @typescript-eslint/no-explicit-any */
function parseJsonArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v === 'string') {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function mapImageRow(row: any): ProductImage {
  return {
    id: row.id,
    url: row.image_url || '',
    thumbUrl: row.thumb_url || undefined,
    storagePath: row.storage_path || undefined,
    thumbPath: row.thumb_path || undefined,
    width: row.width ?? undefined,
    height: row.height ?? undefined,
    displayOrder: Number(row.display_order ?? 0),
  };
}

export function mapProductRow(row: any): Product {
  const images: ProductImage[] = Array.isArray(row.product_images)
    ? row.product_images.map(mapImageRow).filter((i: ProductImage) => i.url).sort((a: ProductImage, b: ProductImage) => a.displayOrder - b.displayOrder)
    : [];
  const primary = images[0];
  const price = Number(row.price) || 0;
  const category: ProductCategory = row.category === 'blouses' ? 'blouses' : 'sarees';
  const shades = parseJsonArray(row.shades);
  const labels = parseJsonArray(row.shade_labels);
  const isBestseller = Boolean(row.is_bestseller) || row.category === 'bestsellers';
  return {
    id: row.id,
    name: row.name || 'Untitled',
    tag: row.tag || (isBestseller ? 'Bestseller' : ''),
    tagClass: TAG_CLASS,
    price,
    priceFormatted: formatINR(price),
    weaveType: row.weave_type || undefined,
    fabric: row.fabric || '',
    category,
    subCategory: row.sub_category || undefined,
    image: primary?.url || '',
    imageThumb: primary?.thumbUrl || primary?.url || '',
    imageRecord: primary,
    images,
    collections: cleanCollectionSlugs(row.collections),
    isDraft: 'is_draft' in row ? Boolean(row.is_draft) : undefined,
    alt: row.alt || row.name || 'EKAM handloom textile',
    shades,
    shadeLabels: labels.length === shades.length ? labels : shades.map((_, i) => labels[i] || `Shade ${i + 1}`),
    description: row.description || '',
    isBestseller,
    isNewArrival: Boolean(row.is_new_arrival) || row.category === 'new-arrivals',
    inStock: row.status !== 'out_of_stock',
    availabilityNote: row.availability_note || '',
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
    deletedAt: row.deleted_at ?? null,
  };
}

export interface ProductFlags {
  isBestseller: boolean;
  isNewArrival: boolean;
  inStock: boolean;
}

function toDbRow(input: ProductInput & ProductFlags & { alt?: string; weaveType?: string; collections?: string[]; isDraft?: boolean }) {
  return {
    name: input.name.trim(),
    price: Math.round(input.price * 100) / 100,
    category: input.category,
    sub_category: input.subCategory?.trim() || null,
    fabric: input.fabric.trim() || null,
    description: input.description.trim(),
    tag: input.tag?.trim() || null,
    alt: input.alt?.trim() || input.name.trim(),
    weave_type: input.weaveType?.trim() || null,
    shades: input.shades,
    shade_labels: input.shadeLabels.map((l) => l.trim()),
    is_bestseller: input.isBestseller,
    is_new_arrival: input.isNewArrival,
    status: (input.inStock ? 'in_stock' : 'out_of_stock') as StockStatus,
    availability_note: input.availabilityNote?.trim() || null,
    // Only sent when the caller provides it (the legacy import does not).
    ...(input.collections !== undefined ? { collections: cleanCollectionSlugs(input.collections) } : {}),
    // Only sent when the form knows the database supports drafts.
    ...(input.isDraft !== undefined ? { is_draft: input.isDraft } : {}),
  };
}

/**
 * True when the database has not been migrated to include products.collections or products.is_draft yet.
 * Saving then retries without those columns so the rest of the product still saves.
 */
function isMissingCollectionsColumn(error: { code?: string; message?: string } | null): boolean {
  return !!error && ['PGRST204', '42703'].includes(error.code || '') && /collections|is_draft/i.test(error.message || '');
}

/* ------------------------------------------------------------------ */
/* Storefront                                                          */
/* ------------------------------------------------------------------ */

/**
 * Live catalog for the storefront. If the database has not been migrated yet
 * (no deleted_at column / no image relationship) it falls back to a plain
 * select so the shop keeps working.
 */
export async function fetchStorefrontProducts(): Promise<Result<Product[]>> {
  try {
    const db = requireClient();
    const { data, error } = await db
      .from('products')
      .select(PRODUCT_SELECT)
      .is('deleted_at', null)
      // Drafts are hidden from the store, including from a signed-in administrator who is browsing it.
      .eq('is_draft', false)
      .order('created_at', { ascending: false })
      .limit(500);
    if (!error) return { ok: true, data: (data || []).map(mapProductRow) };

    if (['42703', 'PGRST200', 'PGRST100'].includes(error.code || '')) {
      const legacy = await db.from('products').select('*').order('created_at', { ascending: false }).limit(500);
      if (legacy.error) return fail(legacy.error, 'Could not load products.');
      return { ok: true, data: (legacy.data || []).map(mapProductRow) };
    }
    return fail(error, 'Could not load products.');
  } catch (err) {
    return fail(err, 'Could not load products.');
  }
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export type ProductSort = 'created_desc' | 'created_asc' | 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc' | 'updated_desc';

export interface ProductQuery {
  page: number;
  pageSize: number;
  search?: string;
  category?: ProductCategory | 'all';
  stock?: StockStatus | 'all';
  flag?: 'all' | 'bestseller' | 'new_arrival' | 'no_image' | 'draft';
  archived?: boolean;
  sort?: ProductSort;
}

const SORTS: Record<ProductSort, { column: string; ascending: boolean }> = {
  created_desc: { column: 'created_at', ascending: false },
  created_asc: { column: 'created_at', ascending: true },
  updated_desc: { column: 'updated_at', ascending: false },
  name_asc: { column: 'name', ascending: true },
  name_desc: { column: 'name', ascending: false },
  price_asc: { column: 'price', ascending: true },
  price_desc: { column: 'price', ascending: false },
};

function buildProductQuery(q: Omit<ProductQuery, 'page' | 'pageSize'>, withCount: boolean) {
  const db = requireClient();
  const noImage = q.flag === 'no_image';
  let query = db.from('products').select(PRODUCT_SELECT, withCount ? { count: 'exact' } : undefined);

  query = q.archived ? query.not('deleted_at', 'is', null) : query.is('deleted_at', null);
  if (q.category && q.category !== 'all') query = query.eq('category', q.category);
  if (q.stock && q.stock !== 'all') query = query.eq('status', q.stock);
  if (q.flag === 'bestseller') query = query.eq('is_bestseller', true);
  if (q.flag === 'new_arrival') query = query.eq('is_new_arrival', true);
  if (q.flag === 'draft') query = query.eq('is_draft', true);
  // PostgREST anti-join: products whose embedded product_images list is empty.
  if (noImage) query = query.is('product_images', null);

  const term = q.search ? sanitizeSearch(q.search) : '';
  if (term) query = query.or(`name.ilike.%${term}%,fabric.ilike.%${term}%,sub_category.ilike.%${term}%`);

  const sort = SORTS[q.sort || 'created_desc'];
  return query.order(sort.column, { ascending: sort.ascending }).order('id', { ascending: true });
}

export async function listAdminProducts(q: ProductQuery): Promise<Result<{ rows: Product[]; total: number }>> {
  try {
    const from = (q.page - 1) * q.pageSize;
    const { data, error, count } = await buildProductQuery(q, true).range(from, from + q.pageSize - 1);
    if (error) return fail(error, 'Could not load products.');
    return { ok: true, data: { rows: (data || []).map(mapProductRow), total: count ?? 0 } };
  } catch (err) {
    return fail(err, 'Could not load products.');
  }
}

/** Fetches every product matching the filters (for CSV export), 1000 rows per request. */
export async function exportAdminProducts(q: Omit<ProductQuery, 'page' | 'pageSize'>): Promise<Result<Product[]>> {
  try {
    const all: Product[] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await buildProductQuery(q, false).range(from, from + 999);
      if (error) return fail(error, 'Export failed.');
      all.push(...(data || []).map(mapProductRow));
      if (!data || data.length < 1000) break;
    }
    return { ok: true, data: all };
  } catch (err) {
    return fail(err, 'Export failed.');
  }
}

export async function getProduct(id: string): Promise<Result<Product>> {
  try {
    const { data, error } = await requireClient().from('products').select(PRODUCT_SELECT).eq('id', id).single();
    if (error) return fail(error, 'Could not load product.');
    return { ok: true, data: mapProductRow(data) };
  } catch (err) {
    return fail(err, 'Could not load product.');
  }
}

export type SaveProductInput = ProductInput & ProductFlags & { alt?: string; weaveType?: string; collections?: string[]; isDraft?: boolean };

/**
 * Creates a product with a client-generated id. Re-submitting the same id
 * (double click, retry after timeout) is detected and treated as success.
 */
export async function createProduct(id: string, input: SaveProductInput): Promise<Result<Product>> {
  try {
    const db = requireClient();
    const row = toDbRow(input);
    let { data, error } = await db.from('products').insert({ id, ...row }).select(PRODUCT_SELECT).single();
    if (isMissingCollectionsColumn(error)) {
      const { collections: _skipCollections, is_draft: _skipDraft, ...withoutCollections } = row;
      ({ data, error } = await db.from('products').insert({ id, ...withoutCollections }).select(PRODUCT_SELECT).single());
    }
    if (error) {
      if (error.code === '23505') return getProduct(id);
      return fail(error, 'Could not create product.');
    }
    return { ok: true, data: mapProductRow(data) };
  } catch (err) {
    return fail(err, 'Could not create product.');
  }
}

/**
 * Creates a draft product from just a name and category, with safe defaults
 * (price 0, no description). It is hidden from the store until published.
 * Used by bulk photo upload. Unlike normal saves it never falls back to a
 * published product: if the database cannot store drafts it reports that.
 */
export async function createDraftProduct(
  id: string,
  name: string,
  category: ProductCategory,
  subCategory?: string,
  extra: { price?: number; collections?: string[] } = {},
): Promise<Result<Product>> {
  const cleanName = name.trim().slice(0, 200) || 'Untitled product';
  try {
    const { data, error } = await requireClient()
      .from('products')
      .insert({
        id,
        name: cleanName,
        price: Number.isFinite(extra.price) && (extra.price as number) >= 0 ? Math.round((extra.price as number) * 100) / 100 : 0,
        category,
        sub_category: subCategory?.trim().slice(0, 80) || null,
        fabric: null,
        description: '',
        tag: null,
        alt: cleanName,
        weave_type: null,
        shades: [],
        shade_labels: [],
        is_bestseller: false,
        is_new_arrival: true,
        status: 'in_stock',
        availability_note: null,
        is_draft: true,
        // Only sent when used, so a database without the column still accepts plain drafts.
        ...(extra.collections && extra.collections.length ? { collections: cleanCollectionSlugs(extra.collections) } : {}),
      })
      .select(PRODUCT_SELECT)
      .single();
    if (error) {
      if (['PGRST204', '42703'].includes(error.code || '') && /is_draft/i.test(error.message || '')) {
        return {
          ok: false,
          code: 'DRAFTS_UNSUPPORTED',
          error: 'Draft products are not set up in the database yet. Run supabase/migrations/20261118000300_product_drafts.sql in the Supabase SQL Editor, then try again.',
        };
      }
      if (['PGRST204', '42703'].includes(error.code || '') && /collections/i.test(error.message || '')) {
        return {
          ok: false,
          code: 'DRAFTS_UNSUPPORTED',
          error: 'Collections are not set up in the database yet. Run supabase/migrations/20261118000200_collections_and_look_requests.sql in the Supabase SQL Editor, or untick the collections, then try again.',
        };
      }
      if (error.code === '23505') return getProduct(id);
      return fail(error, 'Could not create the product.');
    }
    return { ok: true, data: mapProductRow(data) };
  } catch (err) {
    return fail(err, 'Could not create the product.');
  }
}

/**
 * Updates a product only if nobody else changed it since it was loaded
 * (optimistic concurrency on updated_at).
 */
export async function updateProduct(id: string, input: SaveProductInput, expectedUpdatedAt?: string): Promise<Result<Product>> {
  try {
    const db = requireClient();
    const run = (row: Record<string, unknown>) => {
      let query = db.from('products').update(row).eq('id', id);
      if (expectedUpdatedAt) query = query.eq('updated_at', expectedUpdatedAt);
      return query.select(PRODUCT_SELECT);
    };
    const row = toDbRow(input);
    let { data, error } = await run(row);
    if (isMissingCollectionsColumn(error)) {
      const { collections: _skipCollections, is_draft: _skipDraft, ...withoutCollections } = row;
      ({ data, error } = await run(withoutCollections));
    }
    if (error) return fail(error, 'Could not save product.');
    if (!data || data.length === 0) {
      return {
        ok: false,
        code: 'CONFLICT',
        error: 'This product was changed by someone else (or removed) since you opened it. Close the form and reopen it to see the latest version.',
      };
    }
    return { ok: true, data: mapProductRow(data[0]) };
  } catch (err) {
    return fail(err, 'Could not save product.');
  }
}

export interface BulkPatch {
  is_bestseller?: boolean;
  is_new_arrival?: boolean;
  status?: StockStatus;
  availability_note?: string | null;
  is_draft?: boolean;
}

/** Single UPDATE … WHERE id IN (…): applied atomically. */
export async function bulkUpdateProducts(ids: string[], patch: BulkPatch): Promise<Result<number>> {
  if (ids.length === 0) return { ok: true, data: 0 };
  try {
    const { data, error } = await requireClient().from('products').update(patch).in('id', ids).select('id');
    if (error) return fail(error, 'Update failed.');
    return { ok: true, data: data?.length ?? 0 };
  } catch (err) {
    return fail(err, 'Update failed.');
  }
}

/** Soft delete: hides products from the store but keeps them (and order history) intact. */
export async function archiveProducts(ids: string[]): Promise<Result<number>> {
  if (ids.length === 0) return { ok: true, data: 0 };
  try {
    const { data, error } = await requireClient()
      .from('products')
      .update({ deleted_at: new Date().toISOString() })
      .in('id', ids)
      .is('deleted_at', null)
      .select('id');
    if (error) return fail(error, 'Archive failed.');
    return { ok: true, data: data?.length ?? 0 };
  } catch (err) {
    return fail(err, 'Archive failed.');
  }
}

export async function restoreProducts(ids: string[]): Promise<Result<number>> {
  if (ids.length === 0) return { ok: true, data: 0 };
  try {
    const { data, error } = await requireClient().from('products').update({ deleted_at: null }).in('id', ids).select('id');
    if (error) return fail(error, 'Restore failed.');
    return { ok: true, data: data?.length ?? 0 };
  } catch (err) {
    return fail(err, 'Restore failed.');
  }
}

/**
 * Permanently deletes an archived product. Image rows cascade in the database;
 * the files are then removed from Storage. If a product is referenced by an
 * order the database refuses (FK) and nothing is deleted.
 */
export async function deleteProductPermanently(id: string): Promise<Result<{ orphanedFiles: number }>> {
  try {
    const db = requireClient();
    const imgs = await db.from('product_images').select('storage_path, thumb_path').eq('product_id', id);
    if (imgs.error) return fail(imgs.error, 'Delete failed.');

    const { data, error } = await db.from('products').delete().eq('id', id).not('deleted_at', 'is', null).select('id');
    if (error) return fail(error, 'Delete failed.');
    if (!data || data.length === 0) return { ok: false, error: 'Only archived products can be deleted permanently.' };

    const paths = (imgs.data || []).flatMap((r: any) => [r.storage_path, r.thumb_path]).filter(Boolean) as string[];
    let orphanedFiles = 0;
    if (paths.length) {
      const rm = await db.storage.from(PRODUCT_IMAGE_BUCKET).remove(paths);
      if (rm.error) orphanedFiles = paths.length;
    }
    return { ok: true, data: { orphanedFiles } };
  } catch (err) {
    return fail(err, 'Delete failed.');
  }
}
