import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Result } from '../types';

/**
 * Supabase connection is configured at build time only (VITE_SUPABASE_URL /
 * VITE_SUPABASE_ANON_KEY). The publishable key is safe to ship to browsers;
 * all access control is enforced by Row Level Security in the database.
 */
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured =
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(SUPABASE_URL) && SUPABASE_KEY.length > 20;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export const PRODUCT_IMAGE_BUCKET = 'product-images';

export const NOT_CONFIGURED_MESSAGE =
  'The store database is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and rebuild.';

interface PgLikeError {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

/**
 * Converts database/PostgREST errors into short messages that are safe to show
 * in the UI (no SQL, no stack traces). Details are logged to the console for
 * developers.
 */
export function toUserError(err: unknown, fallback = 'Something went wrong. Please try again.'): { error: string; code?: string } {
  const e = (err || {}) as PgLikeError;
  const code = e.code;
  if (import.meta.env.DEV) console.error('[db]', err);

  switch (code) {
    case 'NOT_CONFIGURED':
      return { error: NOT_CONFIGURED_MESSAGE, code };
    case '42501':
      return { error: e.message && !/row-level security/i.test(e.message) ? e.message : 'You do not have permission to do this.', code };
    case '23505':
      return { error: 'This record already exists.', code };
    case '23503':
      return { error: 'This record is referenced by other data (for example, an order) and cannot be removed.', code };
    case '23514':
    case '22023':
    case '22P02':
      return { error: 'Some values are invalid. Please check the form and try again.', code };
    case 'P0002':
      return { error: e.message || 'Not found.', code };
    case 'PGRST116':
      return { error: 'Record not found.', code };
    case 'PGRST204':
    case 'PGRST205':
    case '42703':
    case '42P01':
    case '42883':
      return {
        error: 'The database schema is out of date. Run the migration in supabase/migrations before using the admin panel.',
        code: 'SCHEMA_OUTDATED',
      };
  }
  if (e.message && /Failed to fetch|NetworkError|network/i.test(e.message)) {
    return { error: 'Network error. Check your connection and try again.', code: 'NETWORK' };
  }
  if (e.message && /JWT|token/i.test(e.message)) {
    return { error: 'Your session has expired. Please sign in again.', code: 'AUTH' };
  }
  return { error: fallback, code };
}

export function fail<T>(err: unknown, fallback?: string): Result<T> {
  const { error, code } = toUserError(err, fallback);
  return { ok: false, error, code };
}

export function requireClient(): SupabaseClient {
  if (!supabase) throw Object.assign(new Error(NOT_CONFIGURED_MESSAGE), { code: 'NOT_CONFIGURED' });
  return supabase;
}

export const generateUuid = (): string => crypto.randomUUID();
