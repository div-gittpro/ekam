import type { Result } from '../types';
import { generateUuid, requireClient, fail } from '../lib/supabase';
import { dataUrlToBlob, uploadPrimary } from './images';

/**
 * Recovers data that the previous version of the app kept only in this
 * browser's localStorage. The old code silently dropped every column the live
 * table did not have (image, bestseller flag, stock state, sub-category …), so
 * that information exists nowhere else.
 *
 * Rules (non-destructive):
 *  - Products that already exist in the database: only fields that are still
 *    empty/default in the database are filled in. Name, price and description
 *    are never overwritten.
 *  - Products missing from the database are inserted.
 *  - Images (base64) are uploaded to Storage only if the product has no image.
 *  - Reviews are inserted with a deterministic id, so re-running is safe.
 *  - The legacy cache is cleared only if every item succeeded.
 */

export const LEGACY_KEYS = ['ekam_real_products_live_v2', 'ekam_real_reviews_live_v2', 'ekam_products_v1', 'ekam_reviews_v1'];
const STALE_KEYS = ['ekam_admin_session', 'ekam_admin_creds', 'ekam_supabase_config'];

/* eslint-disable @typescript-eslint/no-explicit-any */
interface LegacyData {
  products: any[];
  reviews: any[];
}

function readArray(key: string): any[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readLegacyData(): LegacyData {
  const byId = new Map<string, any>();
  for (const k of ['ekam_products_v1', 'ekam_real_products_live_v2']) for (const p of readArray(k)) if (p?.id) byId.set(p.id, p);
  const revById = new Map<string, any>();
  for (const k of ['ekam_reviews_v1', 'ekam_real_reviews_live_v2']) for (const r of readArray(k)) if (r?.id) revById.set(r.id, r);
  return { products: [...byId.values()], reviews: [...revById.values()].filter((r) => r.name && r.quote) };
}

/** Removes credentials/sessions the old client-side login stored in plain text. */
export function purgeInsecureLegacyKeys(): void {
  try {
    STALE_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Same algorithm the old code used when it converted ids like "rev-123" for uuid columns. */
function toDeterministicUuid(input: string): string {
  if (UUID.test(input)) return input;
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57, h3 = 0x9e3779b9, h4 = 0x85ebca6b;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ ch, 2246822519);
    h4 = Math.imul(h4 ^ ch, 3266489917);
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  const raw = `${hex(h1)}${hex(h2)}${hex(h3)}${hex(h4)}`;
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-4${raw.slice(13, 16)}-a${raw.slice(17, 20)}-${raw.slice(20, 32)}`;
}

const isBlank = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
const HEX = /^#[0-9a-f]{6}$/i;

export interface ImportReport {
  productsUpdated: number;
  productsCreated: number;
  imagesUploaded: number;
  reviewsCreated: number;
  skipped: number;
  failures: string[];
}

export async function importLegacyData(): Promise<Result<ImportReport>> {
  const report: ImportReport = { productsUpdated: 0, productsCreated: 0, imagesUploaded: 0, reviewsCreated: 0, skipped: 0, failures: [] };
  try {
    const db = requireClient();
    const legacy = readLegacyData();

    const ids = legacy.products.map((p) => toDeterministicUuid(String(p.id)));
    const existing = new Map<string, any>();
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await db.from('products').select('*, product_images(*)').in('id', ids.slice(i, i + 100));
      if (error) return fail(error, 'Could not read existing products.');
      (data || []).forEach((row: any) => existing.set(row.id, row));
    }

    for (const p of legacy.products) {
      const id = toDeterministicUuid(String(p.id));
      const label = p.name || id;
      const shades = Array.isArray(p.shades) ? p.shades.filter((s: string) => HEX.test(s)) : [];
      const labels = Array.isArray(p.shadeLabels) ? p.shadeLabels.slice(0, shades.length).map(String) : [];
      const category = p.category === 'blouses' ? 'blouses' : 'sarees';
      const extended: Record<string, unknown> = {
        sub_category: p.subCategory || null,
        tag: p.tag || null,
        alt: p.alt || null,
        weave_type: p.weaveType || null,
        shades: labels.length === shades.length ? shades : [],
        shade_labels: labels.length === shades.length ? labels : [],
        is_bestseller: Boolean(p.isBestseller) || p.category === 'bestsellers',
        is_new_arrival: Boolean(p.isNewArrival) || p.category === 'new-arrivals',
        availability_note: p.availabilityNote || null,
      };

      try {
        const row = existing.get(id);
        let hasImage = false;
        if (row) {
          hasImage = Array.isArray(row.product_images) && row.product_images.length > 0;
          const patch: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(extended)) {
            if (isBlank(v) || v === false) continue;
            if (isBlank(row[k]) || row[k] === false) patch[k] = v;
          }
          if (p.inStock === false && row.status === 'in_stock') patch.status = 'out_of_stock';
          if (Object.keys(patch).length) {
            const { error } = await db.from('products').update(patch).eq('id', id);
            if (error) throw error;
            report.productsUpdated++;
          } else {
            report.skipped++;
          }
        } else {
          const name = String(p.name || '').trim();
          const description = String(p.description || '').trim();
          if (!name) {
            report.skipped++;
            continue;
          }
          const { error } = await db.from('products').insert({
            id,
            name: name.slice(0, 200),
            price: Math.max(0, Number(p.price) || 0),
            category,
            fabric: p.fabric || null,
            description: description || name,
            status: p.inStock === false ? 'out_of_stock' : 'in_stock',
            ...extended,
          });
          if (error && error.code !== '23505') throw error;
          report.productsCreated++;
        }

        if (!hasImage && typeof p.image === 'string' && p.image.startsWith('data:image/')) {
          const blob = await dataUrlToBlob(p.image);
          if (blob) {
            const up = await uploadPrimary(id, blob);
            if (up.ok) report.imagesUploaded++;
            else report.failures.push(`Image for "${label}": ${up.error}`);
          }
        }
      } catch (err: any) {
        report.failures.push(`Product "${label}": ${err?.message || 'failed'}`);
      }
    }

    for (const r of legacy.reviews) {
      const status = r.status === 'hidden' ? 'hidden' : r.status === 'pending' ? 'pending' : 'approved';
      const quote = String(r.quote || '').trim();
      if (quote.length < 10) {
        report.skipped++;
        continue;
      }
      const { error } = await db.from('reviews').insert({
        id: toDeterministicUuid(String(r.id || generateUuid())),
        customer_name: String(r.name).trim().slice(0, 80),
        location: r.location ? String(r.location).slice(0, 80) : null,
        product_name: r.product || null,
        quote: quote.slice(0, 2000),
        rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
        category: ['bridal', 'connoisseur', 'international'].includes(r.category) ? r.category : 'connoisseur',
        badge: r.badge || null,
        status,
        curator_reply: r.curatorReply || null,
      });
      if (!error) report.reviewsCreated++;
      else if (error.code === '23505') report.skipped++;
      else report.failures.push(`Review by "${r.name}": ${error.message}`);
    }

    if (report.failures.length === 0) LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    return { ok: true, data: report };
  } catch (err) {
    return fail(err, 'Import failed.');
  }
}
