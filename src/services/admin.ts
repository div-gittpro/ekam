import type { Session } from '@supabase/supabase-js';
import type { AdminRole, AdminUser, AuditEntry, CustomerReview, DashboardStats, Result } from '../types';
import { fail, requireClient } from '../lib/supabase';
import { mapReviewRow } from './reviews';

/* eslint-disable @typescript-eslint/no-explicit-any */
const mapAdmin = (r: any): AdminUser => ({
  userId: r.user_id,
  email: r.email,
  displayName: r.display_name ?? null,
  role: r.role === 'owner' ? 'owner' : 'editor',
  isActive: Boolean(r.is_active),
  createdAt: r.created_at,
  lastSignInAt: r.last_sign_in_at ?? null,
});

/* ------------------------------- Auth ------------------------------- */

export async function signIn(email: string, password: string): Promise<Result<Session>> {
  try {
    const { data, error } = await requireClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.session) {
      // Same message for unknown email and wrong password (no account enumeration).
      if (error?.status === 429) return { ok: false, error: 'Too many attempts. Wait a minute and try again.' };
      if (/confirm/i.test(error?.message || '')) return { ok: false, error: 'This account’s email address is not confirmed yet.' };
      return { ok: false, error: 'Incorrect email or password.' };
    }
    return { ok: true, data: data.session };
  } catch (err) {
    return fail(err, 'Sign-in failed.');
  }
}

export async function signOut(): Promise<void> {
  try {
    await requireClient().auth.signOut();
  } catch {
    /* session is cleared locally regardless */
  }
}

export async function sendPasswordReset(email: string): Promise<Result<null>> {
  try {
    // No fragment: Supabase appends the tokens as the fragment, and a plain URL is easiest to allow-list.
    const redirectTo = ``;
    const { error } = await requireClient().auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error && error.status === 429) return { ok: false, error: 'Too many requests. Try again later.' };
    // Always report success so the form cannot be used to discover accounts.
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not send reset email.');
  }
}

/** Exchanges the one-time token from a reset e-mail for a session (only when the person clicks Continue). */
export async function verifyRecoveryLink(tokenHash: string): Promise<Result<Session>> {
  try {
    const { data, error } = await requireClient().auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
    if (error || !data.session) return { ok: false, error: 'This password reset link has expired or was already used. Request a new one.' };
    return { ok: true, data: data.session };
  } catch (err) {
    return fail(err, 'Could not verify the reset link.');
  }
}

/** Changes the password; re-verifies the current one first when provided. */
export async function changePassword(email: string, currentPassword: string | null, newPassword: string): Promise<Result<null>> {
  try {
    const db = requireClient();
    if (currentPassword !== null) {
      const check = await db.auth.signInWithPassword({ email, password: currentPassword });
      if (check.error) return { ok: false, error: 'Your current password is incorrect.' };
    }
    const { error } = await db.auth.updateUser({ password: newPassword });
    if (error) {
      if (/weak|short|characters/i.test(error.message)) return { ok: false, error: error.message };
      if (/different/i.test(error.message)) return { ok: false, error: 'The new password must be different from the current one.' };
      return fail(error, 'Could not change password.');
    }
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not change password.');
  }
}

/* --------------------------- Admin records -------------------------- */

/** The signed-in user's admin record, or null if they are not an administrator. */
export async function getCurrentAdmin(userId: string): Promise<Result<AdminUser | null>> {
  try {
    const { data, error } = await requireClient().from('admin_users').select('*').eq('user_id', userId).maybeSingle();
    if (error) return fail(error, 'Could not verify administrator access.');
    return { ok: true, data: data ? mapAdmin(data) : null };
  } catch (err) {
    return fail(err, 'Could not verify administrator access.');
  }
}

export async function listAdmins(): Promise<Result<AdminUser[]>> {
  try {
    const { data, error } = await requireClient().rpc('admin_list');
    if (error) return fail(error, 'Could not load administrators.');
    return { ok: true, data: (data || []).map(mapAdmin) };
  } catch (err) {
    return fail(err, 'Could not load administrators.');
  }
}

export async function grantAdmin(email: string, role: AdminRole, displayName?: string): Promise<Result<AdminUser>> {
  try {
    const { data, error } = await requireClient().rpc('admin_grant', {
      p_email: email.trim(),
      p_role: role,
      p_display_name: displayName?.trim() || null,
    });
    if (error) return fail(error, 'Could not add administrator.');
    return { ok: true, data: mapAdmin(data) };
  } catch (err) {
    return fail(err, 'Could not add administrator.');
  }
}

export async function updateAdmin(userId: string, role: AdminRole, isActive: boolean): Promise<Result<AdminUser>> {
  try {
    const { data, error } = await requireClient().rpc('admin_update', { p_user_id: userId, p_role: role, p_is_active: isActive });
    if (error) return fail(error, 'Could not update administrator.');
    return { ok: true, data: mapAdmin(data) };
  } catch (err) {
    return fail(err, 'Could not update administrator.');
  }
}

export async function updateOwnProfile(displayName: string): Promise<Result<AdminUser>> {
  try {
    const { data, error } = await requireClient().rpc('admin_update_profile', { p_display_name: displayName });
    if (error) return fail(error, 'Could not update profile.');
    return { ok: true, data: mapAdmin(data) };
  } catch (err) {
    return fail(err, 'Could not update profile.');
  }
}

/* ----------------------------- Dashboard ---------------------------- */

export interface DashboardData {
  stats: DashboardStats;
  pendingReviews: CustomerReview[];
  activity: AuditEntry[];
}

const mapAudit = (r: any): AuditEntry => ({
  id: Number(r.id),
  occurredAt: r.occurred_at,
  actorId: r.actor_id,
  actorEmail: r.actor_email,
  action: r.action,
  entity: r.entity,
  entityId: r.entity_id,
  changes: r.changes,
});

export async function loadDashboard(): Promise<Result<DashboardData>> {
  try {
    const db = requireClient();
    const [stats, pending, activity] = await Promise.all([
      db.rpc('admin_dashboard_stats'),
      db.from('reviews').select('*').eq('status', 'pending').order('created_at', { ascending: false }).limit(5),
      db.from('audit_log').select('*').order('occurred_at', { ascending: false }).limit(8),
    ]);
    if (stats.error) return fail(stats.error, 'Could not load dashboard.');
    if (pending.error) return fail(pending.error, 'Could not load dashboard.');
    if (activity.error) return fail(activity.error, 'Could not load dashboard.');
    return {
      ok: true,
      data: {
        stats: stats.data as DashboardStats,
        pendingReviews: (pending.data || []).map(mapReviewRow),
        activity: (activity.data || []).map(mapAudit),
      },
    };
  } catch (err) {
    return fail(err, 'Could not load dashboard.');
  }
}

/* ------------------------------ Audit ------------------------------- */

export interface AuditQuery {
  page: number;
  pageSize: number;
  entity?: string | 'all';
  action?: AuditEntry['action'] | 'all';
}

export async function listAudit(q: AuditQuery): Promise<Result<{ rows: AuditEntry[]; total: number }>> {
  try {
    let query = requireClient().from('audit_log').select('*', { count: 'exact' });
    if (q.entity && q.entity !== 'all') query = query.eq('entity', q.entity);
    if (q.action && q.action !== 'all') query = query.eq('action', q.action);
    const from = (q.page - 1) * q.pageSize;
    const { data, error, count } = await query.order('occurred_at', { ascending: false }).range(from, from + q.pageSize - 1);
    if (error) return fail(error, 'Could not load activity.');
    return { ok: true, data: { rows: (data || []).map(mapAudit), total: count ?? 0 } };
  } catch (err) {
    return fail(err, 'Could not load activity.');
  }
}
