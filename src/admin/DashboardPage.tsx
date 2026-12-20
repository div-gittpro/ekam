import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ImageOff, MessageSquare, PackageX, Star } from 'lucide-react';
import { loadDashboard, type DashboardData } from '../services/admin';
import { formatINR, formatRelative } from '../lib/format';
import type { AdminContext } from './AdminApp';
import { actorLabel, describeAudit } from './auditText';
import { Button, Card, EmptyState, ErrorBanner, PageHeader, Spinner } from './ui';

function Kpi({ label, value, sub, onClick }: { label: string; value: React.ReactNode; sub?: React.ReactNode; onClick?: () => void }) {
  const body = (
    <>
      <span className="block text-xs font-medium text-stone-500">{label}</span>
      <span className="mt-1 block text-2xl font-semibold tabular-nums text-stone-900">{value}</span>
      {sub && <span className="mt-0.5 block text-xs text-stone-500">{sub}</span>}
    </>
  );
  const cls = 'rounded-lg border border-stone-200 bg-white px-4 py-3.5 text-left';
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} hover:border-stone-300 cursor-pointer`}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function DashboardPage({ ctx }: { ctx: AdminContext }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const res = await loadDashboard();
    if (res.ok) setData(res.data);
    else setError(res.error);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return (<><PageHeader title="Dashboard" /><ErrorBanner message={error} onRetry={load} /></>);
  if (!data) return <Spinner />;

  const s = data.stats;
  const alerts: { icon: React.ElementType; text: string; action: () => void; label: string }[] = [];
  if (s.reviews_pending > 0)
    alerts.push({ icon: MessageSquare, text: `${s.reviews_pending} review${s.reviews_pending === 1 ? '' : 's'} waiting for moderation`, action: () => ctx.navigate('reviews'), label: 'Moderate' });
  if (s.products_without_image > 0)
    alerts.push({ icon: ImageOff, text: `${s.products_without_image} live product${s.products_without_image === 1 ? ' has' : 's have'} no photo`, action: () => ctx.navigate('products'), label: 'Review' });
  if (s.products_out_of_stock > 0)
    alerts.push({ icon: PackageX, text: `${s.products_out_of_stock} product${s.products_out_of_stock === 1 ? ' is' : 's are'} out of stock`, action: () => ctx.navigate('products'), label: 'Review' });

  return (
    <>
      <PageHeader title="Dashboard" description="Live figures from the store database." actions={<Button size="sm" onClick={load}>Refresh</Button>} />

      {s.orders_total !== undefined && (
        <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Orders" value={s.orders_total} sub={`${s.orders_30d ?? 0} in the last 30 days`} />
          <Kpi label="Revenue" value={formatINR(Number(s.revenue_total ?? 0))} sub={`${formatINR(Number(s.revenue_30d ?? 0))} in the last 30 days`} />
          <Kpi
            label="Average order"
            value={s.orders_total ? formatINR(Math.round(Number(s.revenue_total ?? 0) / s.orders_total)) : formatINR(0)}
            sub="Revenue divided by orders"
          />
          <Kpi label="Cancelled orders" value={s.orders_cancelled ?? 0} sub="Not counted in orders or revenue" />
        </div>
      )}      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Live products" value={s.products_active} sub={`${s.products_in_stock} in stock · ${s.products_out_of_stock} out of stock`} onClick={() => ctx.navigate('products')} />
        <Kpi label="Pending reviews" value={s.reviews_pending} sub={`${s.reviews_received_30d} received in the last 30 days`} onClick={() => ctx.navigate('reviews')} />
        <Kpi
          label="Average rating"
          value={s.reviews_avg_rating !== null ? <span className="inline-flex items-center gap-1">{Number(s.reviews_avg_rating).toFixed(1)}<Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden /></span> : '—'}
          sub={`${s.reviews_approved} published review${s.reviews_approved === 1 ? '' : 's'}`}
        />
        <Kpi label="Products added (30 days)" value={s.products_added_30d} sub={`${s.products_archived} archived`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <div className="border-b border-stone-200 px-4 py-3">
              <h2 className="text-sm font-semibold">Needs attention</h2>
            </div>
            {alerts.length === 0 ? (
              <p className="px-4 py-6 text-sm text-stone-500">Nothing needs attention right now.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {alerts.map((a) => (
                  <li key={a.text} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <a.icon className="w-4 h-4 text-amber-600 shrink-0" aria-hidden />
                    <span className="flex-1">{a.text}</span>
                    <Button size="sm" onClick={a.action}>{a.label}</Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
              <h2 className="text-sm font-semibold">Latest pending reviews</h2>
              {s.reviews_pending > 0 && <Button size="sm" variant="ghost" onClick={() => ctx.navigate('reviews')}>View all</Button>}
            </div>
            {data.pendingReviews.length === 0 ? (
              <EmptyState title="No reviews awaiting moderation" />
            ) : (
              <ul className="divide-y divide-stone-100">
                {data.pendingReviews.map((r) => (
                  <li key={r.id} className="px-4 py-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{r.name}</span>
                      <span className="text-xs text-stone-500">{formatRelative(r.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-stone-600">{r.quote}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
              <h2 className="text-sm font-semibold">Recent activity</h2>
              <Button size="sm" variant="ghost" onClick={() => ctx.navigate('activity')}>View log</Button>
            </div>
            {data.activity.length === 0 ? (
              <EmptyState title="No activity recorded yet" />
            ) : (
              <ul className="divide-y divide-stone-100">
                {data.activity.map((a) => (
                  <li key={a.id} className="px-4 py-2.5 text-sm">
                    <p className="text-stone-800">{describeAudit(a)}</p>
                    <p className="text-xs text-stone-500">{actorLabel(a)} · {formatRelative(a.occurredAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="px-4 py-3 text-sm">
            <h2 className="text-sm font-semibold mb-2">Catalogue</h2>
            <dl className="space-y-1.5 text-stone-600">
              <div className="flex justify-between"><dt>Bestsellers</dt><dd className="tabular-nums text-stone-900">{s.products_bestseller}</dd></div>
              <div className="flex justify-between"><dt>New arrivals</dt><dd className="tabular-nums text-stone-900">{s.products_new_arrival}</dd></div>
              <div className="flex justify-between"><dt>Hidden reviews</dt><dd className="tabular-nums text-stone-900">{s.reviews_hidden}</dd></div>
              {ctx.admin.role === 'owner' && (
                <div className="flex justify-between"><dt>Administrators</dt><dd className="tabular-nums text-stone-900">{s.admins_active} active{s.admins_inactive ? ` · ${s.admins_inactive} inactive` : ''}</dd></div>
              )}
            </dl>
          </Card>

          {s.products_active === 0 && (
            <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
              The storefront has no live products.
            </div>
          )}
        </div>
      </div>
    </>
  );
}
