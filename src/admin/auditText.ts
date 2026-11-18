import type { AuditEntry } from '../types';

const ENTITY: Record<string, string> = {
  products: 'product',
  product_images: 'product image',
  reviews: 'review',
  admin_users: 'administrator',
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function nameOf(e: AuditEntry): string {
  const c = (e.changes || {}) as any;
  const pick = (k: string) => (typeof c[k] === 'string' ? c[k] : c[k]?.to ?? c[k]?.from);
  return pick('name') || pick('customer_name') || pick('email') || '';
}

/** One-line, human-readable summary of an audit entry. */
export function describeAudit(e: AuditEntry): string {
  const what = ENTITY[e.entity] || e.entity;
  const label = nameOf(e);
  const suffix = label ? ` “${label}”` : '';
  if (e.action === 'INSERT') return e.entity === 'reviews' && !e.actorId ? `New review submitted${suffix}` : `Created ${what}${suffix}`;
  if (e.action === 'DELETE') return `Deleted ${what}${suffix}`;

  const keys = Object.keys(e.changes || {});
  const c = (e.changes || {}) as any;
  if (keys.includes('deleted_at')) return c.deleted_at?.to ? `Archived ${what}${suffix}` : `Restored ${what}${suffix}`;
  if (keys.includes('status') && e.entity === 'reviews') return `Review${suffix} set to ${c.status?.to}`;
  if (keys.includes('status') && e.entity === 'products') return `${what[0].toUpperCase()}${what.slice(1)}${suffix} marked ${String(c.status?.to).replace('_', ' ')}`;
  if (keys.includes('is_active')) return `${c.is_active?.to ? 'Activated' : 'Deactivated'} ${what}${suffix}`;
  if (keys.includes('role')) return `Changed role of ${what}${suffix} to ${c.role?.to}`;
  const fields = keys.filter((k) => !['updated_at'].includes(k)).map((k) => k.replace(/_/g, ' '));
  return `Updated ${what}${suffix}${fields.length ? ` (${fields.slice(0, 4).join(', ')}${fields.length > 4 ? '…' : ''})` : ''}`;
}

export const actorLabel = (e: AuditEntry) => e.actorEmail || (e.actorId ? 'Administrator' : 'Storefront visitor');
