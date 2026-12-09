import type { Result } from '../types';
import { fail, requireClient } from '../lib/supabase';
import { LOOK_OPTIONS, type LookOptionId } from '../lib/collections';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface LookRequestInput {
  productId: string;
  productName: string;
  items: LookOptionId[];
  name: string;
  phone: string;
  email?: string;
  note?: string;
}

export interface LookRequest {
  id: string;
  productId: string | null;
  productName: string;
  items: string[];
  name: string;
  phone: string;
  email: string | null;
  note: string | null;
  status: 'new' | 'done';
  createdAt: string;
}

const OPTION_LABEL: Record<string, string> = Object.fromEntries(LOOK_OPTIONS.map((o) => [o.id, o.label]));
export const lookOptionLabel = (id: string) => OPTION_LABEL[id] ?? id;

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export type LookErrors = Partial<Record<'items' | 'name' | 'phone' | 'email' | 'note', string>>;

/** Keeps digits and a leading plus. */
export function cleanPhone(raw: string): string {
  const trimmed = raw.trim();
  return (trimmed.startsWith('+') ? '+' : '') + trimmed.replace(/\D/g, '');
}

export function validateLook(input: Pick<LookRequestInput, 'items' | 'name' | 'phone' | 'email' | 'note'>): LookErrors {
  const errors: LookErrors = {};
  if (input.items.length === 0) errors.items = 'Choose at least one option.';
  const name = input.name.trim();
  if (!name) errors.name = 'Please enter your name.';
  else if (name.length > 80) errors.name = 'Name is too long.';
  const digits = cleanPhone(input.phone).replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) errors.phone = 'Enter a valid phone or WhatsApp number.';
  if (input.email && input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) errors.email = 'Enter a valid email address.';
  if ((input.note ?? '').length > 500) errors.note = 'Please keep the note under 500 characters.';
  return errors;
}

/* ------------------------------------------------------------------ */
/* WhatsApp helpers                                                    */
/* ------------------------------------------------------------------ */

/** The store's WhatsApp number (digits with country code), set at build time. */
const ADMIN_WHATSAPP = String(import.meta.env.VITE_ADMIN_WHATSAPP || '').replace(/\D/g, '');

/** Indian mobile numbers are often typed without the country code. */
function withCountryCode(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? '91' + digits : digits;
}

export const hasAdminWhatsApp = ADMIN_WHATSAPP.length >= 8;

export function whatsappUrl(toNumber: string, text: string): string {
  return `https://wa.me/${withCountryCode(toNumber)}?text=${encodeURIComponent(text)}`;
}

/** Link that opens WhatsApp to the store with the request pre-written. Null when no store number is configured. */
export function storeWhatsAppUrl(input: LookRequestInput, pageUrl: string): string | null {
  if (!hasAdminWhatsApp) return null;
  const lines = [
    'Hello EKAM, I would like help completing my look.',
    '',
    `Saree: ${input.productName}`,
    `Add-ons: ${input.items.map(lookOptionLabel).join(', ')}`,
    `Name: ${input.name.trim()}`,
    `Phone: ${cleanPhone(input.phone)}`,
    ...(input.note?.trim() ? [`Note: ${input.note.trim()}`] : []),
    '',
    pageUrl,
  ];
  return whatsappUrl(ADMIN_WHATSAPP, lines.join('\n'));
}

/* ------------------------------------------------------------------ */
/* Storefront                                                          */
/* ------------------------------------------------------------------ */

const NOT_READY = 'Style requests are not available just yet. Please try again later.';

export async function submitLookRequest(input: LookRequestInput): Promise<Result<null>> {
  const errors = validateLook(input);
  const first = Object.values(errors)[0];
  if (first) return { ok: false, error: first };
  try {
    // No .select(): visitors may insert but cannot read requests back.
    const { error } = await requireClient()
      .from('look_requests')
      .insert({
        product_id: input.productId,
        product_name: input.productName.slice(0, 200),
        items: input.items,
        customer_name: input.name.trim(),
        phone: cleanPhone(input.phone),
        email: input.email?.trim() || null,
        note: input.note?.trim() || null,
      });
    if (error) {
      if (['PGRST205', '42P01', 'PGRST204', '42703'].includes(error.code || '')) return { ok: false, error: NOT_READY, code: 'SCHEMA_OUTDATED' };
      return fail(error, 'We could not send your request. Please try again.');
    }
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'We could not send your request. Please try again.');
  }
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

/* eslint-disable @typescript-eslint/no-explicit-any */
const mapRow = (r: any): LookRequest => ({
  id: r.id,
  productId: r.product_id ?? null,
  productName: r.product_name || '',
  items: Array.isArray(r.items) ? r.items.map(String) : [],
  name: r.customer_name || '',
  phone: r.phone || '',
  email: r.email ?? null,
  note: r.note ?? null,
  status: r.status === 'done' ? 'done' : 'new',
  createdAt: r.created_at,
});

export async function listLookRequests(): Promise<Result<LookRequest[]>> {
  try {
    const { data, error } = await requireClient().from('look_requests').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) {
      if (['PGRST205', '42P01'].includes(error.code || '')) {
        return { ok: false, error: 'The look requests table does not exist yet. Run supabase/migrations/20261118000200_collections_and_look_requests.sql in the SQL Editor.', code: 'SCHEMA_OUTDATED' };
      }
      return fail(error, 'Could not load look requests.');
    }
    return { ok: true, data: (data || []).map(mapRow) };
  } catch (err) {
    return fail(err, 'Could not load look requests.');
  }
}

export async function setLookStatus(id: string, status: 'new' | 'done'): Promise<Result<null>> {
  try {
    const { data, error } = await requireClient().from('look_requests').update({ status }).eq('id', id).select('id');
    if (error) return fail(error, 'Could not update the request.');
    if (!data || data.length === 0) return { ok: false, error: 'That request no longer exists.' };
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not update the request.');
  }
}

export async function deleteLookRequest(id: string): Promise<Result<null>> {
  try {
    const { error } = await requireClient().from('look_requests').delete().eq('id', id);
    if (error) return fail(error, 'Could not delete the request.');
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not delete the request.');
  }
}
