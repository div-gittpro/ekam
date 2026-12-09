import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Plus, Star, Trash2, X } from 'lucide-react';
import type { Product, ProductCategory, ProductImage } from '../types';
import { createProduct, updateProduct, type SaveProductInput } from '../services/products';
import { addProductImage, MAX_PRODUCT_IMAGES, removeProductImage, reorderProductImages } from '../services/images';
import { generateUuid } from '../lib/supabase';
import { formatINR } from '../lib/format';
import { hasErrors, validateImageFile, validateProduct, type FieldErrors } from '../lib/validation';
import { SAREE_SUBCATEGORIES, BLOUSE_SUBCATEGORIES } from '../lib/catalog';
import { COLLECTION_GROUPS } from '../lib/collections';
import { Button, ErrorBanner, Field, Input, Modal, Select, Textarea, Toggle, useFeedback } from './ui';
import { useFileDrop } from './useFileDrop';

/** One tile in the photo gallery: an image already stored, or a file waiting to be uploaded on save. */
type GalleryItem =
  | { key: string; kind: 'saved'; image: ProductImage }
  | { key: string; kind: 'new'; file: File; preview: string };

const savedItems = (p: Product | null): GalleryItem[] =>
  (p?.images ?? []).map((image) => ({ key: image.id, kind: 'saved' as const, image }));

interface FormState extends SaveProductInput {
  priceText: string;
}

function initialState(p: Product | null): FormState {
  return {
    name: p?.name ?? '',
    price: p?.price ?? 0,
    priceText: p ? String(p.price) : '',
    category: p?.category ?? 'sarees',
    subCategory: p?.subCategory ?? '',
    fabric: p?.fabric ?? '',
    weaveType: p?.weaveType ?? '',
    description: p?.description ?? '',
    tag: p?.tag && p.tag !== 'Bestseller' ? p.tag : '',
    alt: p?.alt && p.alt !== p.name ? p.alt : '',
    availabilityNote: p?.availabilityNote ?? '',
    shades: p?.shades ?? [],
    shadeLabels: p?.shadeLabels ?? [],
    collections: p?.collections ?? [],
    isDraft: p?.isDraft,
    isBestseller: p?.isBestseller ?? false,
    isNewArrival: p?.isNewArrival ?? !p,
    inStock: p?.inStock ?? true,
  };
}

export function ProductForm({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: (message: string) => void }) {
  const { confirm } = useFeedback();
  const isNew = !product;
  // Client-generated id: makes "create" idempotent if the request is retried.
  const [id] = useState(() => product?.id ?? generateUuid());
  const [form, setForm] = useState<FormState>(() => initialState(product));
  const initial = useMemo(() => JSON.stringify(initialState(product)), [product]);
  const initialImageOrder = useMemo(() => (product?.images ?? []).map((i) => i.id).join(','), [product]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Photos: all changes (add, remove, reorder) are applied when the form is saved.
  const [items, setItems] = useState<GalleryItem[]>(() => savedItems(product));
  const [removed, setRemoved] = useState<ProductImage[]>([]);
  // After a partial failure (product saved, a photo failed) we continue as an edit.
  const [saved, setSaved] = useState<Product | null>(product);
  const fileRef = useRef<HTMLInputElement>(null);

  // Release blob preview URLs when the form closes.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(
    () => () => {
      itemsRef.current.forEach((i) => i.kind === 'new' && URL.revokeObjectURL(i.preview));
    },
    [],
  );

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const imagesDirty =
    removed.length > 0 ||
    items.some((i) => i.kind === 'new') ||
    items.filter((i) => i.kind === 'saved').map((i) => i.key).join(',') !== initialImageOrder;
  const dirty = JSON.stringify(form) !== initial || imagesDirty;

  const requestClose = async () => {
    if (saving) return;
    if (dirty && !(await confirm({ title: 'Discard changes?', message: 'Your unsaved changes will be lost.', confirmLabel: 'Discard', danger: true }))) return;
    onClose();
  };

  const pickFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    addFiles(files);
  };

  /** Used by both the file picker and drag and drop. */
  const addFiles = (files: File[]) => {
    if (files.length === 0) return;
    const room = MAX_PRODUCT_IMAGES - items.length;
    const accepted: GalleryItem[] = [];
    let problem = '';
    for (const file of files) {
      const err = validateImageFile(file);
      if (err) {
        problem = `${file.name}: ${err}`;
        continue;
      }
      if (accepted.length >= room) {
        problem = `A product can have at most ${MAX_PRODUCT_IMAGES} photos. Extra files were skipped.`;
        break;
      }
      accepted.push({ key: generateUuid(), kind: 'new', file, preview: URL.createObjectURL(file) });
    }
    setErrors((x) => {
      const { image: _omit, ...rest } = x;
      return problem ? { ...rest, image: problem } : rest;
    });
    if (accepted.length) setItems((cur) => [...cur, ...accepted]);
  };

  const drop = useFileDrop(addFiles, saving || items.length >= MAX_PRODUCT_IMAGES);

  const moveItem = (from: number, to: number) =>
    setItems((cur) => {
      if (to < 0 || to >= cur.length) return cur;
      const next = [...cur];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });

  const removeItem = (index: number) => {
    const item = items[index];
    if (item.kind === 'saved') setRemoved((r) => [...r, item.image]);
    else URL.revokeObjectURL(item.preview);
    setItems((cur) => cur.filter((_, i) => i !== index));
  };

  /**
   * Applies photo changes after the product row is saved:
   * deletions, then uploads (new ones are appended), then the final order.
   * Returns an error message, or null on success.
   */
  const syncImages = async (): Promise<string | null> => {
    for (const img of removed) {
      const rm = await removeProductImage(img);
      if (!rm.ok) return `Product details were saved, but a photo could not be removed: ${rm.error}`;
      setRemoved((r) => r.filter((x) => x.id !== img.id));
    }

    let nextOrder = Math.max(-1, ...items.map((i) => (i.kind === 'saved' ? i.image.displayOrder : -1))) + 1;
    const resolved: GalleryItem[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'saved') {
        resolved.push(item);
        continue;
      }
      const up = await addProductImage(id, item.file, nextOrder++);
      if (!up.ok) {
        // Keep what already uploaded as saved items so a retry does not duplicate them.
        setItems([...resolved, ...items.slice(i)]);
        return `Product details were saved, but a photo was not: ${up.error}`;
      }
      URL.revokeObjectURL(item.preview);
      resolved.push({ key: up.data.id, kind: 'saved', image: up.data });
    }

    const finalImages = resolved.map((r) => (r.kind === 'saved' ? r.image : null)).filter(Boolean) as ProductImage[];
    const ord = await reorderProductImages(finalImages);
    setItems(resolved);
    if (!ord.ok) return `Product details were saved, but the photo order was not: ${ord.error}`;
    return null;
  };

  const subOptions: readonly string[] = form.category === 'blouses' ? BLOUSE_SUBCATEGORIES : SAREE_SUBCATEGORIES;
  const isCustomSub = !!form.subCategory && !subOptions.includes(form.subCategory);
  const [customSub, setCustomSub] = useState(isCustomSub);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    const price = Number(form.priceText);
    const input: SaveProductInput = { ...form, price: form.priceText.trim() === '' ? NaN : price };
    const errs = validateProduct(input, { draft: !!form.isDraft });
    // A draft needs a real price before it can go live.
    if (product?.isDraft && !form.isDraft && !(input.price > 0)) errs.price = 'Add a price above 0 before publishing.';
    setErrors(errs);
    if (hasErrors(errs)) return;

    setSaving(true);
    try {
      const res = saved ? await updateProduct(id, input, saved.updatedAt) : await createProduct(id, input);
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      const current = res.data;
      setSaved(current);

      const imageProblem = await syncImages();
      if (imageProblem) {
        setFormError(imageProblem);
        return;
      }
      onSaved(isNew ? `“${current.name}” created.` : `“${current.name}” saved.`);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const toggleCollection = (slug: string) =>
    setForm((f) => {
      const cur = f.collections ?? [];
      return { ...f, collections: cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug] };
    });

  const setShade = (i: number, key: 'shades' | 'shadeLabels', v: string) =>
    setForm((f) => {
      const arr = [...f[key]];
      arr[i] = v;
      return { ...f, [key]: arr };
    });

  const tileBtn =
    'flex h-8 w-8 sm:h-7 sm:w-7 cursor-pointer items-center justify-center rounded border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';

  return (
    <Modal
      title={saved ? `Edit product` : 'Add product'}
      size="lg"
      onClose={requestClose}
      footer={
        <>
          <Button onClick={requestClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" type="submit" form="product-form" loading={saving}>
            {saved ? 'Save changes' : 'Create product'}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="space-y-5" noValidate>
        {formError && <ErrorBanner message={formError} />}

        {form.isDraft !== undefined && (
          <section className={`rounded-md border p-3 ${form.isDraft ? 'border-amber-300 bg-amber-50' : 'border-stone-200'}`}>
            <Toggle checked={!!form.isDraft} onChange={(v) => set('isDraft', v)} label="Draft (hidden from the store)" />
            <p className="mt-1.5 text-xs text-stone-600">
              {form.isDraft
                ? 'Add the real details, then switch this off and save to show the product in the store. A price above 0 is needed to publish.'
                : 'This product is visible in the store. Switch on to hide it without archiving it.'}
            </p>
          </section>
        )}

        {/* Photos: files can also be dragged onto this whole area */}
        <section
          {...drop.bind}
          className={`relative space-y-3 rounded-lg transition-colors ${drop.dragging ? 'bg-burgundy/5 outline-2 outline-dashed outline-offset-4 outline-burgundy/50' : ''}`}
        >
          {drop.dragging && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-white/75 text-sm font-medium text-burgundy">
              Drop photos to add them
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-stone-800">
                Photos <span className="font-normal text-stone-500">({items.length}/{MAX_PRODUCT_IMAGES})</span>
              </p>
              <p className="text-xs text-stone-500">
                The first photo is the main one shown on the store. JPG, PNG or WEBP up to 15 MB each; resized to 1600 px and converted to WebP. You can drag and drop files onto this area.
              </p>
            </div>
            <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickFiles} />
            <Button
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={saving || items.length >= MAX_PRODUCT_IMAGES}
              icon={<ImagePlus className="w-4 h-4" />}
            >
              Add photos
            </Button>
          </div>

          {items.length === 0 ? (
            <div className="flex h-28 items-center justify-center rounded-md border border-dashed border-stone-300 bg-stone-50 text-xs text-stone-500">
              Drag and drop photos here, or use Add photos
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {items.map((item, idx) => {
                const src = item.kind === 'new' ? item.preview : item.image.thumbUrl || item.image.url;
                return (
                  <li key={item.key} className="space-y-1.5">
                    <div className="relative aspect-[3/4] overflow-hidden rounded-md border border-stone-200 bg-stone-100">
                      <img src={src} alt={`Product photo ${idx + 1}`} className="h-full w-full object-cover object-top" />
                      {idx === 0 && (
                        <span className="absolute left-1.5 top-1.5 rounded bg-burgundy px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white">
                          Main
                        </span>
                      )}
                      {item.kind === 'new' && (
                        <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white">
                          New
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <button type="button" className={tileBtn} aria-label={`Move photo ${idx + 1} earlier`} disabled={saving || idx === 0} onClick={() => moveItem(idx, idx - 1)}>
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className={tileBtn} aria-label={`Make photo ${idx + 1} the main photo`} title="Make main photo" disabled={saving || idx === 0} onClick={() => moveItem(idx, 0)}>
                        <Star className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className={tileBtn} aria-label={`Move photo ${idx + 1} later`} disabled={saving || idx === items.length - 1} onClick={() => moveItem(idx, idx + 1)}>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className={`${tileBtn} hover:!border-red-200 hover:!bg-red-50 hover:!text-red-600`} aria-label={`Remove photo ${idx + 1}`} disabled={saving} onClick={() => removeItem(idx)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {removed.length > 0 && (
            <p className="text-xs text-red-600">
              {removed.length} photo{removed.length > 1 ? 's' : ''} will be removed when you save.
            </p>
          )}
          {items.some((i) => i.kind === 'new') && <p className="text-xs text-stone-500">New photos are uploaded when you save.</p>}
          {errors.image && <p className="text-xs text-red-600">{errors.image}</p>}
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name}>
            {(fid, d) => <Input id={fid} aria-describedby={d} invalid={!!errors.name} value={form.name} maxLength={200} onChange={(e) => set('name', e.target.value)} />}
          </Field>
          <Field label="Price (INR)" required error={errors.price} hint={form.priceText && !errors.price ? formatINR(Number(form.priceText)) : undefined}>
            {(fid, d) => (
              <Input id={fid} aria-describedby={d} invalid={!!errors.price} type="number" inputMode="decimal" min={0} step="1" value={form.priceText} onChange={(e) => set('priceText', e.target.value)} />
            )}
          </Field>
          <Field label="Category" required error={errors.category}>
            {(fid) => (
              <Select
                id={fid}
                value={form.category}
                onChange={(e) => {
                  set('category', e.target.value as ProductCategory);
                  set('subCategory', '');
                  setCustomSub(false);
                }}
              >
                <option value="sarees">Sarees</option>
                <option value="blouses">Blouses</option>
              </Select>
            )}
          </Field>
          <Field label="Sub-category" error={errors.subCategory}>
            {(fid) =>
              customSub ? (
                <div className="flex gap-2">
                  <Input id={fid} value={form.subCategory} maxLength={80} placeholder="Custom sub-category" onChange={(e) => set('subCategory', e.target.value)} />
                  <Button size="sm" variant="ghost" onClick={() => { setCustomSub(false); set('subCategory', ''); }}>List</Button>
                </div>
              ) : (
                <Select
                  id={fid}
                  value={form.subCategory || ''}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setCustomSub(true);
                      set('subCategory', '');
                    } else set('subCategory', e.target.value);
                  }}
                >
                  <option value="">None</option>
                  {subOptions.map((s) => (
                    <option key={s} value={s}>{form.category === 'blouses' ? (s === 'ready-made' ? 'Ready-made' : 'Unstitched fabric') : s}</option>
                  ))}
                  <option value="__custom__">Other…</option>
                </Select>
              )
            }
          </Field>
          <Field label="Fabric" error={errors.fabric}>
            {(fid) => <Input id={fid} value={form.fabric} maxLength={120} placeholder="e.g. Katan silk" onChange={(e) => set('fabric', e.target.value)} />}
          </Field>
          <Field label="Weave / technique">
            {(fid) => <Input id={fid} value={form.weaveType} maxLength={120} placeholder="e.g. Kadhwa" onChange={(e) => set('weaveType', e.target.value)} />}
          </Field>
        </div>

        <Field label="Description" required error={errors.description}>
          {(fid, d) => <Textarea id={fid} aria-describedby={d} invalid={!!errors.description} rows={4} maxLength={5000} value={form.description} onChange={(e) => set('description', e.target.value)} />}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Badge text" hint="Optional label on the product card, e.g. “Handloom”." error={errors.tag}>
            {(fid, d) => <Input id={fid} aria-describedby={d} value={form.tag} maxLength={40} onChange={(e) => set('tag', e.target.value)} />}
          </Field>
          <Field label="Image alt text" hint="Describes the photos for screen readers. Defaults to the name.">
            {(fid, d) => <Input id={fid} aria-describedby={d} value={form.alt} maxLength={200} onChange={(e) => set('alt', e.target.value)} />}
          </Field>
        </div>

        {/* Collections */}
        <section className="rounded-md border border-stone-200 p-4">
          <div className="mb-3">
            <p className="text-xs font-medium text-stone-700">Collections</p>
            <p className="text-xs text-stone-500">Tick every collection this product belongs to. It will appear on each of those pages in the store.</p>
          </div>
          <div className="space-y-4">
            {COLLECTION_GROUPS.map((g) => (
              <fieldset key={g.id}>
                <legend className="mb-1.5 text-xs font-medium text-stone-600">{g.title}</legend>
                <div className="flex flex-wrap gap-1.5">
                  {g.items.map((item) => {
                    const on = (form.collections ?? []).includes(item.slug);
                    return (
                      <label
                        key={item.slug}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-burgundy/40 ${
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
        </section>
        {/* Availability & flags */}
        <section className="rounded-md border border-stone-200 p-4 space-y-3">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Toggle checked={form.inStock} onChange={(v) => set('inStock', v)} label="In stock" />
            <Toggle checked={form.isBestseller} onChange={(v) => set('isBestseller', v)} label="Bestseller" />
            <Toggle checked={form.isNewArrival} onChange={(v) => set('isNewArrival', v)} label="New arrival" />
          </div>
          <Field label={form.inStock ? 'Dispatch note' : 'Restock note'} hint={form.inStock ? 'Optional, e.g. “Ships in 2 days”.' : 'Shown to customers, e.g. “Back on 15 Dec”.'} error={errors.availabilityNote}>
            {(fid, d) => <Input id={fid} aria-describedby={d} value={form.availabilityNote} maxLength={200} onChange={(e) => set('availabilityNote', e.target.value)} />}
          </Field>
        </section>

        {/* Colours */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-medium text-stone-700">Colours</p>
            <Button
              size="sm"
              variant="ghost"
              disabled={form.shades.length >= 12}
              onClick={() => setForm((f) => ({ ...f, shades: [...f.shades, '#7d2228'], shadeLabels: [...f.shadeLabels, ''] }))}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Add colour
            </Button>
          </div>
          {form.shades.length === 0 && <p className="text-xs text-stone-500">No colour options. Customers will add the product as shown.</p>}
          <div className="space-y-2">
            {form.shades.map((hex, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="color" aria-label={`Colour ${i + 1}`} value={hex} onChange={(e) => setShade(i, 'shades', e.target.value)} className="h-9 w-10 cursor-pointer rounded border border-stone-300" />
                <Input aria-label={`Colour ${i + 1} name`} placeholder="Colour name" maxLength={40} value={form.shadeLabels[i] || ''} onChange={(e) => setShade(i, 'shadeLabels', e.target.value)} />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove colour ${i + 1}`}
                  onClick={() => setForm((f) => ({ ...f, shades: f.shades.filter((_, j) => j !== i), shadeLabels: f.shadeLabels.filter((_, j) => j !== i) }))}
                  icon={<X className="w-4 h-4" />}
                />
              </div>
            ))}
          </div>
          {errors.shades && <p className="mt-1 text-xs text-red-600">{errors.shades}</p>}
        </section>
      </form>
    </Modal>
  );
}
