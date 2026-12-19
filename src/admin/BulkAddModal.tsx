import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Loader2, Trash2, UploadCloud, XCircle } from 'lucide-react';
import type { ProductCategory } from '../types';
import { createDraftProduct } from '../services/products';
import { addProductImage } from '../services/images';
import { generateUuid } from '../lib/supabase';
import { validateImageFile, LIMITS } from '../lib/validation';
import { formatINR } from '../lib/format';
import { COLLECTION_GROUPS } from '../lib/collections';
import { SAREE_SUBCATEGORIES, BLOUSE_SUBCATEGORIES } from '../lib/catalog';
import { Button, ErrorBanner, Field, Input, Modal, Select, useFeedback } from './ui';
import { useFileDrop } from './useFileDrop';

const MAX_FILES = 60;
const CONCURRENCY = 3;

type Status = 'ready' | 'working' | 'done' | 'error';

interface Item {
  key: string;
  file: File;
  /** Typed by the admin. Empty means "use the default name". */
  customName: string;
  /** Typed by the admin. Empty means "use the price for all products". */
  customPrice: string;
  preview: string;
  status: Status;
  error?: string;
}

/** "IMG_2041-red_saree.JPG" becomes "IMG 2041 red saree". */
function nameFromFile(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return base || 'Untitled product';
}

/** '' means not set; NaN means invalid. */
function parsePrice(text: string): number | null {
  const s = text.trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n <= LIMITS.maxPrice ? n : Number.NaN;
}

const signature = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

/**
 * Drop many photos and get one draft product per photo. Drafts get default
 * values (price 0, no description) and stay hidden from the store until they
 * are edited and published.
 */
export function BulkAddModal({ onClose, onFinished }: { onClose: () => void; onFinished: (createdCount: number) => void }) {
  const { confirm } = useFeedback();
  const [items, setItems] = useState<Item[]>([]);
  const [category, setCategory] = useState<ProductCategory>('sarees');
  const [subCategory, setSubCategory] = useState('');
  const subOptions: readonly string[] = category === 'blouses' ? BLOUSE_SUBCATEGORIES : SAREE_SUBCATEGORIES;
  const subLabel = (v: string) => (v === 'ready-made' ? 'Ready-made Blouse' : v === 'unstitched' ? 'Unstitched Blouse Fabric' : v);
  /** The sub-category name unless the admin typed one; the file name when no sub-category is chosen. */
  const nameOf = (i: Item) => i.customName.trim() || (subCategory ? subLabel(subCategory) : nameFromFile(i.file.name));
  const [price, setPrice] = useState('');
  const [collections, setCollections] = useState<string[]>([]);
  const toggleCollection = (slug: string) => setCollections((cur) => (cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug]));
  /** Own price if typed, otherwise the price for all, otherwise 0. */
  const priceOf = (i: Item) => {
    const own = parsePrice(i.customPrice);
    if (own !== null) return own;
    const all = parsePrice(price);
    return all === null ? 0 : all;
  };
  const priceProblem = (() => {
    if (Number.isNaN(parsePrice(price))) return 'Enter a valid price (0 or more) for all products.';
    const bad = items.find((i) => Number.isNaN(parsePrice(i.customPrice)));
    return bad ? `Check the price for ${bad.file.name}.` : '';
  })();
  const [phase, setPhase] = useState<'pick' | 'running' | 'finished'>('pick');
  const [notice, setNotice] = useState('');
  const [fatal, setFatal] = useState('');
  const [runTotal, setRunTotal] = useState(0);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const createdRef = useRef(new Map<string, string>()); // item key -> product id
  const stopRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      itemsRef.current.forEach((i) => URL.revokeObjectURL(i.preview));
    },
    [],
  );

  const patch = (key: string, p: Partial<Item>) => setItems((cur) => cur.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const addFiles = (files: File[]) => {
    if (phase !== 'pick' || files.length === 0) return;
    const known = new Set(itemsRef.current.map((i) => signature(i.file)));
    const next: Item[] = [];
    let rejected = 0;
    let duplicates = 0;
    let overLimit = 0;
    for (const f of files) {
      if (validateImageFile(f)) {
        rejected += 1;
        continue;
      }
      if (known.has(signature(f))) {
        duplicates += 1;
        continue;
      }
      if (itemsRef.current.length + next.length >= MAX_FILES) {
        overLimit += 1;
        continue;
      }
      known.add(signature(f));
      next.push({ key: generateUuid(), file: f, customName: '', customPrice: '', preview: URL.createObjectURL(f), status: 'ready' });
    }
    if (next.length) setItems((cur) => [...cur, ...next]);
    const parts: string[] = [];
    if (rejected) parts.push(`${rejected} file${rejected === 1 ? '' : 's'} skipped (only JPG, PNG or WEBP images up to 15 MB)`);
    if (duplicates) parts.push(`${duplicates} duplicate${duplicates === 1 ? '' : 's'} ignored`);
    if (overLimit) parts.push(`${overLimit} not added (limit is ${MAX_FILES} photos per batch)`);
    setNotice(parts.join('. '));
  };

  const drop = useFileDrop(addFiles, phase !== 'pick');

  const removeItem = (key: string) => {
    const item = itemsRef.current.find((i) => i.key === key);
    if (item) URL.revokeObjectURL(item.preview);
    setItems((cur) => cur.filter((i) => i.key !== key));
  };

  /** Creates the product for each item, then uploads its photo. Retries skip products that already exist. */
  const run = async (keys: string[]) => {
    setPhase('running');
    setFatal('');
    setRunTotal(keys.length);
    stopRef.current = false;
    const queue = [...keys];

    const worker = async () => {
      while (!stopRef.current) {
        const key = queue.shift();
        if (!key) return;
        const item = itemsRef.current.find((i) => i.key === key);
        if (!item) continue;
        patch(key, { status: 'working', error: undefined });

        let productId = createdRef.current.get(key);
        if (!productId) {
          const id = generateUuid();
          const res = await createDraftProduct(id, nameOf(item), category, subCategory || undefined, { price: priceOf(item), collections });
          if (!res.ok) {
            if (res.code === 'DRAFTS_UNSUPPORTED') {
              // Nothing can succeed until the database is updated: stop instead of failing every photo.
              stopRef.current = true;
              setFatal(res.error);
              patch(key, { status: 'ready' });
              return;
            }
            patch(key, { status: 'error', error: res.error });
            continue;
          }
          productId = id;
          createdRef.current.set(key, id);
        }

        const img = await addProductImage(productId, item.file, 0);
        if (!img.ok) {
          patch(key, { status: 'error', error: `Product created, but its photo was not uploaded: ${img.error}` });
          continue;
        }
        patch(key, { status: 'done' });
      }
    };

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, keys.length) }, worker));
    // Anything still marked "working" was cut short by Stop.
    setItems((cur) => cur.map((i) => (i.status === 'working' ? { ...i, status: 'ready' } : i)));
    setPhase('finished');
  };

  const done = items.filter((i) => i.status === 'done').length;
  const failed = items.filter((i) => i.status === 'error');
  const waiting = items.filter((i) => i.status === 'ready');
  const finishedCount = items.filter((i) => i.status === 'done' || i.status === 'error').length;
  const createdCount = createdRef.current.size;

  const requestClose = async () => {
    if (phase === 'running') return;
    if (phase === 'finished') return onFinished(createdCount);
    if (items.length > 0 && !(await confirm({ title: 'Discard these photos?', message: 'Nothing has been created yet.', confirmLabel: 'Discard', danger: true }))) return;
    onClose();
  };

  const footer =
    phase === 'pick' ? (
      <>
        <Button onClick={requestClose}>Cancel</Button>
        <Button variant="primary" disabled={items.length === 0 || !!priceProblem} onClick={() => run(items.map((i) => i.key))} icon={<UploadCloud className="w-4 h-4" />}>
          {items.length === 0 ? 'Create draft products' : `Create ${items.length} draft product${items.length === 1 ? '' : 's'}`}
        </Button>
      </>
    ) : phase === 'running' ? (
      <Button onClick={() => (stopRef.current = true)}>Stop after the current ones</Button>
    ) : (
      <>
        {fatal && <Button onClick={() => setPhase('pick')}>Back</Button>}
        {!fatal && waiting.length > 0 && <Button onClick={() => run(waiting.map((i) => i.key))}>Continue with {waiting.length} remaining</Button>}
        {failed.length > 0 && <Button onClick={() => run(failed.map((i) => i.key))}>Retry {failed.length} failed</Button>}
        <Button variant="primary" onClick={() => onFinished(createdCount)}>
          {createdCount > 0 ? 'Done, show drafts' : 'Close'}
        </Button>
      </>
    );

  return (
    <Modal title="Bulk add products" size="lg" onClose={requestClose} footer={footer}>
      <div className="space-y-4">
        {fatal && <ErrorBanner message={fatal} />}

        {phase === 'pick' && (
          <>
            <div
              {...drop.bind}
              role="button"
              tabIndex={0}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileRef.current?.click();
                }
              }}
              aria-label="Drop photos here or press Enter to choose files"
              className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40 ${
                drop.dragging ? 'border-burgundy bg-burgundy/5' : 'border-stone-300 bg-stone-50 hover:border-stone-400'
              }`}
            >
              <UploadCloud className={`mb-2 h-8 w-8 ${drop.dragging ? 'text-burgundy' : 'text-stone-400'}`} aria-hidden />
              <p className="text-sm font-medium text-stone-800">{drop.dragging ? 'Drop to add these photos' : 'Drag and drop photos here'}</p>
              <p className="mt-0.5 text-xs text-stone-500">or click to choose files. JPG, PNG or WEBP, up to {MAX_FILES} photos at a time.</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = '';
                addFiles(files);
              }}
            />
            {notice && <p role="status" className="text-xs text-amber-800">{notice}</p>}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category for these products">
                {(id) => (
                  <Select
                    id={id}
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as ProductCategory);
                      setSubCategory('');
                    }}
                  >
                    <option value="sarees">Sarees</option>
                    <option value="blouses">Blouses</option>
                  </Select>
                )}
              </Field>
              <Field label="Sub-category">
                {(id) => (
                  <Select id={id} value={subCategory} onChange={(e) => setSubCategory(e.target.value)}>
                    <option value="">None</option>
                    {subOptions.map((s) => (
                      <option key={s} value={s}>{subLabel(s)}</option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <p className="-mt-2 text-xs text-stone-500">
              Each photo becomes one draft product, named after the sub-category unless you type a name below
              {subCategory ? '' : ' (with no sub-category, the file name is used)'}. Drafts stay hidden from the store until you make them live.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Price for all products (INR)" hint="Optional. You can type a different price on any photo below." error={Number.isNaN(parsePrice(price)) ? 'Enter a valid price (0 or more).' : undefined}>
                {(id, d) => (
                  <Input
                    id={id}
                    aria-describedby={d}
                    invalid={Number.isNaN(parsePrice(price))}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step="1"
                    placeholder="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                )}
              </Field>
            </div>

            <details className="rounded-md border border-stone-200 p-3 [&[open]>summary_.chev]:rotate-180">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-stone-800 [&::-webkit-details-marker]:hidden">
                <span>
                  Collections{' '}
                  <span className="font-normal text-stone-500">{collections.length ? `(${collections.length} selected)` : '(optional)'}</span>
                </span>
                <ChevronDown className="chev h-4 w-4 text-stone-400 transition-transform" aria-hidden />
              </summary>
              <p className="mt-2 text-xs text-stone-500">Every product in this batch will be added to the collections you tick.</p>
              <div className="mt-3 space-y-4">
                {COLLECTION_GROUPS.map((g) => (
                  <fieldset key={g.id}>
                    <legend className="mb-1.5 text-xs font-medium text-stone-600">{g.title}</legend>
                    <div className="flex flex-wrap gap-1.5">
                      {g.items.map((item) => {
                        const on = collections.includes(item.slug);
                        return (
                          <label
                            key={item.slug}
                            className={`inline-flex cursor-pointer items-center rounded-full border px-3 py-1.5 text-xs transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-burgundy/40 ${
                              on ? 'border-burgundy bg-burgundy text-white' : 'border-stone-300 bg-white text-stone-700 hover:border-stone-400'
                            }`}
                          >
                            <input type="checkbox" checked={on} onChange={() => toggleCollection(item.slug)} className="sr-only" />
                            {item.name}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            </details>
          </>
        )}

        {phase !== 'pick' && (
          <div aria-live="polite">
            <div className="mb-1 flex items-center justify-between text-xs text-stone-600">
              <span>
                {phase === 'running'
                  ? `Creating products… ${Math.min(finishedCount, runTotal || items.length)} of ${runTotal || items.length}`
                  : `${done} created${failed.length ? `, ${failed.length} failed` : ''}${waiting.length ? `, ${waiting.length} not started` : ''}`}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={finishedCount}>
              <div className="h-full bg-burgundy transition-all duration-300" style={{ width: `${items.length ? (finishedCount / items.length) * 100 : 0}%` }} />
            </div>
          </div>
        )}

        {items.length > 0 && (
          <ul className="max-h-[42vh] divide-y divide-stone-100 overflow-y-auto rounded-md border border-stone-200">
            {items.map((i) => (
              <li key={i.key} className="flex items-center gap-3 p-2">
                <img src={i.preview} alt="" className="h-14 w-11 shrink-0 rounded border border-stone-200 object-cover object-top" />
                <div className="min-w-0 flex-1">
                  {phase === 'pick' ? (
                    <div className="flex gap-2">
                      <div className="min-w-0 flex-1">
                        <Input aria-label={`Name for ${i.file.name}`} value={i.customName} placeholder={nameOf(i)} maxLength={200} onChange={(e) => patch(i.key, { customName: e.target.value })} />
                      </div>
                      <div className="w-28 shrink-0">
                        <Input
                          aria-label={`Price for ${i.file.name}`}
                          invalid={Number.isNaN(parsePrice(i.customPrice))}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step="1"
                          value={i.customPrice}
                          placeholder={price.trim() || '0'}
                          onChange={(e) => patch(i.key, { customPrice: e.target.value })}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="truncate text-sm font-medium text-stone-900">{nameOf(i)}</p>
                  )}
                  <p className="mt-0.5 truncate text-xs text-stone-500">{i.file.name}{phase !== 'pick' && `  Â·  ${formatINR(priceOf(i))}`}</p>
                  {i.error && <p className="mt-0.5 text-xs text-red-700">{i.error}</p>}
                </div>
                <div className="shrink-0 pr-1" aria-label={i.status}>
                  {i.status === 'working' && <Loader2 className="h-4 w-4 animate-spin text-stone-500" aria-hidden />}
                  {i.status === 'done' && <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />}
                  {i.status === 'error' && <XCircle className="h-4 w-4 text-red-600" aria-hidden />}
                  {phase === 'pick' && (
                    <Button size="sm" variant="ghost" onClick={() => removeItem(i.key)} aria-label={`Remove ${i.file.name}`} icon={<Trash2 className="h-3.5 w-3.5 text-stone-500" />} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {phase === 'pick' && priceProblem && <p role="alert" className="text-xs text-red-700">{priceProblem}</p>}
      </div>
    </Modal>
  );
}
