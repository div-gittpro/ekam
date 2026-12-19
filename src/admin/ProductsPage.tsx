import React, { useCallback, useEffect, useState } from 'react';
import { Archive, Download, ImageOff, Package, Pencil, Plus, RotateCcw, Search, Trash2, UploadCloud } from 'lucide-react';
import type { Product, ProductCategory, StockStatus } from '../types';
import {
  archiveProducts, bulkUpdateProducts, deleteProductPermanently, exportAdminProducts, listAdminProducts, restoreProducts,
  type BulkPatch, type ProductQuery, type ProductSort,
} from '../services/products';
import { formatDate, formatINR } from '../lib/format';
import { downloadCsv, toCsv } from '../lib/csv';
import type { AdminContext } from './AdminApp';
import { ProductForm } from './ProductForm';
import { BulkAddModal } from './BulkAddModal';
import { Badge, Button, Card, EmptyState, ErrorBanner, Input, PageHeader, Pagination, Select, Spinner, useDebounced, useFeedback, useLatest } from './ui';

const PAGE_SIZE = 20;

export function ProductsPage({ ctx: _ctx }: { ctx: AdminContext }) {
  const { toast, confirm } = useFeedback();
  const isCurrent = useLatest();

  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const [category, setCategory] = useState<ProductCategory | 'all'>('all');
  const [stock, setStock] = useState<StockStatus | 'all'>('all');
  const [flag, setFlag] = useState<NonNullable<ProductQuery['flag']>>('all');
  const [archived, setArchived] = useState(false);
  const [sort, setSort] = useState<ProductSort>('created_desc');
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<Product[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  // Drafts across every page (for "select all drafts"), and how many exist.
  const [draftPool, setDraftPool] = useState<Product[]>([]);
  const [draftCount, setDraftCount] = useState<number | null>(null);

  const filters = { search: debounced, category, stock, flag, archived, sort };

  const load = useCallback(async () => {
    const stillCurrent = isCurrent();
    setError('');
    const res = await listAdminProducts({ page, pageSize: PAGE_SIZE, ...filters });
    if (!stillCurrent()) return;
    if (!res.ok) {
      setError(res.error);
      setRows([]);
      return;
    }
    // If a filter change or deletion emptied the current page, step back.
    if (res.data.rows.length === 0 && page > 1 && res.data.total > 0) {
      setPage(Math.ceil(res.data.total / PAGE_SIZE));
      return;
    }
    setRows(res.data.rows);
    setTotal(res.data.total);
    // Count drafts for the "select all drafts" bar; fails quietly if the database has no drafts yet.
    const drafts = await listAdminProducts({ page: 1, pageSize: 1, flag: 'draft', archived: false });
    if (stillCurrent()) setDraftCount(drafts.ok ? drafts.data.total : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debounced, category, stock, flag, archived, sort, isCurrent]);

  useEffect(() => {
    load();
  }, [load]);

  // Reset paging and selection whenever filters change.
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [debounced, category, stock, flag, archived, sort]);

  const ids = [...selected];
  const allOnPage = !!rows && rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allOnPage ? new Set() : new Set(rows?.map((r) => r.id)));
  const toggleOne = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const runBulk = async (label: string, fn: () => Promise<{ ok: boolean; data?: number; error?: string }>) => {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (res.ok) {
      toast(`${label}: ${res.data} product${res.data === 1 ? '' : 's'}.`);
      setSelected(new Set());
      load();
    } else toast(res.error || 'Failed', 'error');
  };

  const bulk = (patch: BulkPatch, label: string) => runBulk(label, () => bulkUpdateProducts(ids, patch));

  /** Selects every draft, on every page. */
  const selectAllDrafts = async () => {
    setBusy(true);
    const res = await exportAdminProducts({ flag: 'draft', archived: false, sort });
    setBusy(false);
    if (!res.ok) return toast(res.error, 'error');
    setDraftPool(res.data);
    setSelected(new Set(res.data.map((p) => p.id)));
  };

  const knownProducts = new Map([...draftPool, ...(rows ?? [])].map((p) => [p.id, p]));
  const selectedDrafts = ids.map((id) => knownProducts.get(id)).filter((p): p is Product => !!p && !!p.isDraft);

  /** Makes the selected drafts visible in the store, after a warning if any still cost 0 rupees. */
  const makeLive = async () => {
    const drafts = selectedDrafts;
    if (drafts.length === 0) return toast('None of the selected products are drafts.', 'error');
    const unpriced = drafts.filter((p) => !(p.price > 0)).length;
    const ok = await confirm({
      title: `Make ${drafts.length} draft${drafts.length === 1 ? '' : 's'} live?`,
      message: unpriced ? (
        <>
          <p>They will appear in the store straight away.</p>
          <p className="mt-2">
            <strong>{unpriced}</strong> of them still {unpriced === 1 ? 'has' : 'have'} a price of {'\u20B9'}0 and will show as {'\u20B9'}0. Cancel if you want to add prices first.
          </p>
        </>
      ) : (
        'They will appear in the store straight away.'
      ),
      confirmLabel: 'Make live',
      danger: unpriced > 0,
    });
    if (!ok) return;
    await runBulk('Made live', () => bulkUpdateProducts(drafts.map((p) => p.id), { is_draft: false }));
    setDraftPool([]);
  };

  const afterBulkAdd = (created: number) => {
    setBulkOpen(false);
    if (created === 0) return;
    toast(`Created ${created} draft product${created === 1 ? '' : 's'}. Open each one to add the real details, then publish.`);
    setSearch('');
    if (archived) setArchived(false);
    if (flag !== 'draft') setFlag('draft');
    else load();
  };

  const archive = async (targetIds: string[]) => {
    const ok = await confirm({
      title: targetIds.length === 1 ? 'Archive product?' : `Archive ${targetIds.length} products?`,
      message: 'Archived products are hidden from the store. Order history and images are kept, and you can restore them at any time.',
      confirmLabel: 'Archive',
      danger: true,
    });
    if (ok) runBulk('Archived', () => archiveProducts(targetIds));
  };

  const restore = (targetIds: string[]) => runBulk('Restored', () => restoreProducts(targetIds));

  const destroy = async (p: Product) => {
    const ok = await confirm({
      title: 'Delete permanently?',
      message: (
        <>
          <p>
            “{p.name}” and its images will be removed permanently. This cannot be undone.
          </p>
          <p className="mt-2 text-stone-500">Products that appear in orders cannot be deleted; keep them archived instead.</p>
        </>
      ),
      confirmLabel: 'Delete permanently',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    const res = await deleteProductPermanently(p.id);
    setBusy(false);
    if (res.ok) {
      toast(res.data.orphanedFiles ? 'Product deleted, but some image files could not be removed from storage.' : 'Product deleted.', res.data.orphanedFiles ? 'error' : 'success');
      load();
    } else toast(res.error, 'error');
  };

  const exportCsv = async () => {
    setBusy(true);
    const res = await exportAdminProducts(filters);
    setBusy(false);
    if (!res.ok) return toast(res.error, 'error');
    const csv = toCsv(res.data, [
      { header: 'ID', value: (p) => p.id },
      { header: 'Name', value: (p) => p.name },
      { header: 'Category', value: (p) => p.category },
      { header: 'Sub-category', value: (p) => p.subCategory },
      { header: 'Fabric', value: (p) => p.fabric },
      { header: 'Price (INR)', value: (p) => p.price },
      { header: 'Stock', value: (p) => (p.inStock ? 'In stock' : 'Out of stock') },
      { header: 'Availability note', value: (p) => p.availabilityNote },
      { header: 'Bestseller', value: (p) => (p.isBestseller ? 'Yes' : 'No') },
      { header: 'New arrival', value: (p) => (p.isNewArrival ? 'Yes' : 'No') },
      { header: 'Image URL', value: (p) => p.image },
      { header: 'Photo count', value: (p) => p.images.length },
      { header: 'Collections', value: (p) => p.collections.join(' | ') },
      { header: 'All image URLs', value: (p) => p.images.map((i) => i.url).join(' | ') },
      { header: 'Created', value: (p) => p.createdAt },
      { header: 'Updated', value: (p) => p.updatedAt },
      { header: 'Archived', value: (p) => p.deletedAt },
    ]);
    downloadCsv(`products-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    toast(`Exported ${res.data.length} products.`);
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="Catalogue, stock and merchandising flags."
        actions={
          <>
            <Button onClick={exportCsv} disabled={busy} icon={<Download className="w-4 h-4" />}>Export CSV</Button>
            <Button onClick={() => setBulkOpen(true)} icon={<UploadCloud className="w-4 h-4" />}>Bulk add</Button>
            <Button variant="primary" onClick={() => setEditing('new')} icon={<Plus className="w-4 h-4" />}>Add product</Button>
          </>
        }
      />

      <Card>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3">
          <div className="inline-flex rounded-md border border-stone-300 p-0.5 text-sm" role="tablist">
            {[false, true].map((a) => (
              <button
                key={String(a)}
                type="button"
                role="tab"
                aria-selected={archived === a}
                onClick={() => setArchived(a)}
                className={`rounded px-3 py-1.5 sm:py-1 cursor-pointer ${archived === a ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'}`}
              >
                {a ? 'Archived' : 'Live'}
              </button>
            ))}
          </div>
          <div className="relative min-w-0 basis-full sm:basis-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden />
            <Input aria-label="Search products" placeholder="Search name, fabric, sub-category" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
          </div>
          <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as ProductCategory | 'all')} className="w-[calc(50%-0.25rem)] sm:w-auto">
            <option value="all">All categories</option>
            <option value="sarees">Sarees</option>
            <option value="blouses">Blouses</option>
          </Select>
          <Select aria-label="Stock" value={stock} onChange={(e) => setStock(e.target.value as StockStatus | 'all')} className="w-[calc(50%-0.25rem)] sm:w-auto">
            <option value="all">Any stock</option>
            <option value="in_stock">In stock</option>
            <option value="out_of_stock">Out of stock</option>
          </Select>
          <Select aria-label="Flag" value={flag} onChange={(e) => setFlag(e.target.value as NonNullable<ProductQuery['flag']>)} className="w-[calc(50%-0.25rem)] sm:w-auto">
            <option value="all">All products</option>
            <option value="bestseller">Bestsellers</option>
            <option value="new_arrival">New arrivals</option>
            <option value="no_image">Missing photo</option>
            <option value="draft">Drafts</option>
          </Select>
          <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as ProductSort)} className="w-[calc(50%-0.25rem)] sm:w-auto">
            <option value="created_desc">Newest first</option>
            <option value="created_asc">Oldest first</option>
            <option value="updated_desc">Recently updated</option>
            <option value="name_asc">Name A–Z</option>
            <option value="name_desc">Name Z–A</option>
            <option value="price_asc">Price low–high</option>
            <option value="price_desc">Price high–low</option>
          </Select>
        </div>

        {/* Drafts waiting to go live */}
        {!archived && !!draftCount && (
          <div className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <span className="mr-auto">
              {draftCount} draft product{draftCount === 1 ? ' is' : 's are'} hidden from the store.
            </span>
            {flag !== 'draft' && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setFlag('draft')}>Show drafts</Button>
            )}
            <Button size="sm" disabled={busy} onClick={selectAllDrafts}>
              Select all {draftCount} draft{draftCount === 1 ? '' : 's'}
            </Button>
          </div>
        )}

        {/* Bulk actions */}
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 bg-stone-50 px-3 py-2 text-sm">
            <span className="mr-1 font-medium">{selected.size} selected</span>
            {!archived ? (
              <>
                <Button size="sm" disabled={busy} onClick={() => bulk({ status: 'in_stock' }, 'Marked in stock')}>In stock</Button>
                <Button size="sm" disabled={busy} onClick={() => bulk({ status: 'out_of_stock' }, 'Marked out of stock')}>Out of stock</Button>
                <Button size="sm" disabled={busy} onClick={() => bulk({ is_bestseller: true }, 'Tagged bestseller')}>Bestseller on</Button>
                <Button size="sm" disabled={busy} onClick={() => bulk({ is_bestseller: false }, 'Untagged bestseller')}>Bestseller off</Button>
                <Button size="sm" disabled={busy} onClick={() => bulk({ is_new_arrival: true }, 'Tagged new arrival')}>New arrival on</Button>
                <Button size="sm" disabled={busy} onClick={() => bulk({ is_new_arrival: false }, 'Untagged new arrival')}>New arrival off</Button>
                {rows?.some((r) => r.isDraft !== undefined) && (
                  <>
                    {selectedDrafts.length > 0 && (
                      <Button size="sm" variant="primary" disabled={busy} onClick={makeLive}>
                        Make live ({selectedDrafts.length})
                      </Button>
                    )}
                    <Button size="sm" disabled={busy} onClick={() => bulk({ is_draft: true }, 'Moved to drafts')}>Make draft</Button>
                  </>
                )}
                <Button size="sm" variant="danger" disabled={busy} onClick={() => archive(ids)} icon={<Archive className="w-3.5 h-3.5" />}>Archive</Button>
              </>
            ) : (
              <Button size="sm" disabled={busy} onClick={() => restore(ids)} icon={<RotateCcw className="w-3.5 h-3.5" />}>Restore</Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
          </div>
        )}

        {error && <div className="p-3"><ErrorBanner message={error} onRetry={load} /></div>}

        {rows === null ? (
          <Spinner />
        ) : rows.length === 0 && !error ? (
          <EmptyState
            icon={<Package className="w-5 h-5" />}
            title={archived ? 'No archived products' : debounced || category !== 'all' || stock !== 'all' || flag !== 'all' ? 'No products match these filters' : 'No products yet'}
            action={!archived && !debounced && <Button variant="primary" onClick={() => setEditing('new')} icon={<Plus className="w-4 h-4" />}>Add product</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs font-medium text-stone-500">
                <tr>
                  <th className="w-10 px-3 py-2.5">
                    <input type="checkbox" aria-label="Select all on this page" checked={allOnPage} onChange={toggleAll} className="cursor-pointer" />
                  </th>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="hidden md:table-cell px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5 text-right">Price</th>
                  <th className="px-3 py-2.5">Stock</th>
                  <th className="hidden lg:table-cell px-3 py-2.5">Flags</th>
                  <th className="hidden xl:table-cell px-3 py-2.5">Updated</th>
                  <th className="px-3 py-2.5 text-right"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((p) => (
                  <tr key={p.id} className={selected.has(p.id) ? 'bg-stone-50' : 'hover:bg-stone-50/60'}>
                    <td className="px-3 py-2">
                      <input type="checkbox" aria-label={`Select ${p.name}`} checked={selected.has(p.id)} onChange={() => toggleOne(p.id)} className="cursor-pointer" />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-10 shrink-0 overflow-hidden rounded border border-stone-200 bg-stone-100">
                          {p.imageThumb ? (
                            <img src={p.imageThumb} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-stone-400" title="No photo">
                              <ImageOff className="w-4 h-4" aria-label="No photo" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button type="button" onClick={() => setEditing(p)} className="block max-w-[150px] sm:max-w-[260px] truncate text-left font-medium text-stone-900 hover:underline cursor-pointer">
                              {p.name}
                            </button>
                            {p.isDraft && <Badge tone="amber">Draft</Badge>}
                          </div>
                          <p className="truncate text-xs text-stone-500">{[p.subCategory, p.fabric].filter(Boolean).join(' · ') || '—'}</p>
                          {(p.isBestseller || p.isNewArrival) && (
                            <div className="mt-1 flex flex-wrap gap-1 lg:hidden">
                              {p.isBestseller && <Badge tone="amber">Bestseller</Badge>}
                              {p.isNewArrival && <Badge tone="blue">New</Badge>}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="hidden md:table-cell px-3 py-2 capitalize text-stone-700">{p.category}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(p.price)}</td>
                    <td className="px-3 py-2">
                      {p.inStock ? <Badge tone="green">In stock</Badge> : <Badge tone="red">Out of stock</Badge>}
                      {!p.inStock && p.availabilityNote && <p className="mt-0.5 max-w-[160px] truncate text-xs text-stone-500">{p.availabilityNote}</p>}
                    </td>
                    <td className="hidden lg:table-cell px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {p.isBestseller && <Badge tone="amber">Bestseller</Badge>}
                        {p.isNewArrival && <Badge tone="blue">New</Badge>}
                        {!p.isBestseller && !p.isNewArrival && <span className="text-stone-400">—</span>}
                      </div>
                    </td>
                    <td className="hidden xl:table-cell px-3 py-2 whitespace-nowrap text-stone-500">{formatDate(p.updatedAt)}</td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        {!archived ? (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} icon={<Pencil className="w-3.5 h-3.5" />} />
                            <Button size="sm" variant="ghost" onClick={() => archive([p.id])} aria-label={`Archive ${p.name}`} icon={<Archive className="w-3.5 h-3.5" />} />
                          </>
                        ) : (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => restore([p.id])} aria-label={`Restore ${p.name}`} icon={<RotateCcw className="w-3.5 h-3.5" />} />
                            <Button size="sm" variant="ghost" onClick={() => destroy(p)} aria-label={`Delete ${p.name} permanently`} icon={<Trash2 className="w-3.5 h-3.5 text-red-600" />} />
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows && rows.length > 0 && <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />}
      </Card>

      {bulkOpen && <BulkAddModal onClose={() => setBulkOpen(false)} onFinished={afterBulkAdd} />}

      {editing && (
        <ProductForm
          product={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(msg) => {
            toast(msg);
            load();
          }}
        />
      )}
    </>
  );
}
