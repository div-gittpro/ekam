import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Grid3x3, LayoutGrid, SlidersHorizontal, X } from 'lucide-react';
import type { Product } from '../types';
import { COLLECTION_GROUPS } from '../lib/collections';
import { formatINR } from '../lib/format';

/* ------------------------------------------------------------------ */
/* Types and pure helpers                                              */
/* ------------------------------------------------------------------ */

type SortKey = 'featured' | 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

const SORTS: Array<{ value: SortKey; label: string; short: string }> = [
  { value: 'featured', label: 'Featured', short: 'Sort by' },
  { value: 'newest', label: 'Newest first', short: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High', short: 'Price: Low' },
  { value: 'price_desc', label: 'Price: High to Low', short: 'Price: High' },
  { value: 'name_asc', label: 'Name: A to Z', short: 'A to Z' },
];

interface Filters {
  categories: string[];
  collections: string[];
  fabrics: string[];
  colours: string[];
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
}

const EMPTY_FILTERS: Filters = { categories: [], collections: [], fabrics: [], colours: [], minPrice: '', maxPrice: '', inStockOnly: false };

type Facet = 'categories' | 'collections' | 'fabrics' | 'colours' | 'price' | 'stock';
type ListFacet = 'categories' | 'collections' | 'fabrics' | 'colours';

const norm = (s: string) => s.trim().toLowerCase();

/** Colour groups shoppers filter by. Each product's swatches are sorted into these from their hex values. */
const COLOUR_FAMILIES: Array<{ key: string; label: string; hex: string }> = [
  { key: 'red', label: 'Red', hex: '#C62828' },
  { key: 'maroon', label: 'Maroon', hex: '#6D1A24' },
  { key: 'pink', label: 'Pink', hex: '#E58AA8' },
  { key: 'orange', label: 'Orange', hex: '#E8791E' },
  { key: 'gold', label: 'Gold', hex: '#C59B4B' },
  { key: 'yellow', label: 'Yellow', hex: '#F2CB3C' },
  { key: 'green', label: 'Green', hex: '#2F7D4F' },
  { key: 'blue', label: 'Blue', hex: '#2A5DA8' },
  { key: 'purple', label: 'Purple', hex: '#6F3C95' },
  { key: 'brown', label: 'Brown', hex: '#6B4226' },
  { key: 'beige', label: 'Beige / Cream', hex: '#E6D8BE' },
  { key: 'grey', label: 'Grey', hex: '#8C8C8C' },
  { key: 'black', label: 'Black', hex: '#1E1917' },
  { key: 'white', label: 'White', hex: '#F7F7F4' },
];

export function colourFamily(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  if (l < 0.13) return 'black';
  if (l > 0.93 && s < 0.35) return 'white';
  if (s < 0.12) return l < 0.45 ? 'grey' : l > 0.8 ? 'white' : 'grey';
  if (h >= 345 || h < 12) return l >= 0.72 ? 'pink' : l < 0.35 ? 'maroon' : 'red';
  if (h < 40) return l < 0.36 ? 'brown' : s < 0.45 && l > 0.7 ? 'beige' : h >= 32 && s < 0.7 && l < 0.66 ? 'gold' : 'orange';
  if (h < 70) return l > 0.8 || s < 0.3 ? 'beige' : h < 50 && s < 0.7 && l < 0.66 ? 'gold' : 'yellow';
  if (h < 170) return 'green';
  if (h < 250) return 'blue';
  if (h < 290) return 'purple';
  return l >= 0.55 ? 'pink' : 'purple';
}

const coloursOf = (p: Product): Set<string> => {
  const out = new Set<string>();
  p.shades.forEach((hex) => {
    const f = colourFamily(hex);
    if (f) out.add(f);
  });
  return out;
};

function matches(p: Product, f: Filters, skip?: Facet): boolean {
  if (skip !== 'categories' && f.categories.length && !f.categories.includes(p.subCategory || '')) return false;
  if (skip !== 'collections' && f.collections.length && !f.collections.some((c) => p.collections.includes(c))) return false;
  if (skip !== 'fabrics' && f.fabrics.length && !f.fabrics.includes(norm(p.fabric || ''))) return false;
  if (skip !== 'colours' && f.colours.length) {
    const have = coloursOf(p);
    if (!f.colours.some((c) => have.has(c))) return false;
  }
  if (skip !== 'price') {
    const min = f.minPrice === '' ? null : Number(f.minPrice);
    const max = f.maxPrice === '' ? null : Number(f.maxPrice);
    if (min !== null && Number.isFinite(min) && p.price < min) return false;
    if (max !== null && Number.isFinite(max) && p.price > max) return false;
  }
  if (skip !== 'stock' && f.inStockOnly && !p.inStock) return false;
  return true;
}

function sortProducts(list: Product[], key: SortKey): Product[] {
  const copy = [...list];
  switch (key) {
    case 'price_asc':
      return copy.sort((a, b) => a.price - b.price);
    case 'price_desc':
      return copy.sort((a, b) => b.price - a.price);
    case 'name_asc':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'newest':
      return copy.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    default:
      // Featured: bestsellers first, then products that are in stock, otherwise the store's own order.
      return copy
        .map((p, i) => ({ p, i }))
        .sort((a, b) => Number(b.p.isBestseller) - Number(a.p.isBestseller) || Number(b.p.inStock) - Number(a.p.inStock) || a.i - b.i)
        .map((x) => x.p);
  }
}

interface Option {
  key: string;
  label: string;
  count: number;
  hex?: string;
}

/* ------------------------------------------------------------------ */
/* Filter panel (module level so typing in a price box never remounts) */
/* ------------------------------------------------------------------ */

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details open className="group border-b border-gold/25">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-charcoal [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 text-charcoal/50 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

function FilterPanel({
  categoryHeading,
  categories,
  collections,
  fabrics,
  colours,
  bounds,
  filters,
  onToggle,
  onPrice,
  onStock,
  stockCount,
}: {
  categoryHeading: string;
  categories: Option[];
  /** Grouped like the header menu (Craft Traditions, Mood, Season, Occasion). Only groups with options are shown. */
  collections: Array<{ id: string; title: string; options: Option[] }>;
  fabrics: Option[];
  colours: Option[];
  bounds: { min: number; max: number };
  filters: Filters;
  onToggle: (facet: ListFacet, key: string) => void;
  onPrice: (which: 'minPrice' | 'maxPrice', value: string) => void;
  onStock: (v: boolean) => void;
  stockCount: number;
}) {
  const checkRow = (facet: 'categories' | 'collections' | 'fabrics', o: Option, selected: boolean) => (
    <li key={o.key}>
      <label className={`flex items-center gap-3 py-1.5 text-sm ${o.count === 0 && !selected ? 'opacity-40' : 'cursor-pointer'}`}>
        <input
          type="checkbox"
          checked={selected}
          disabled={o.count === 0 && !selected}
          onChange={() => onToggle(facet, o.key)}
          className="h-4 w-4 shrink-0 cursor-pointer rounded border-gold/50 accent-burgundy"
        />
        <span className="flex-1 text-charcoal/85">{o.label}</span>
        <span className="text-xs tabular-nums text-charcoal/40">{o.count}</span>
      </label>
    </li>
  );

  return (
    <div>
      {categories.length > 0 && (
        <Group title={categoryHeading}>
          <ul>{categories.map((o) => checkRow('categories', o, filters.categories.includes(o.key)))}</ul>
        </Group>
      )}
      {collections.length > 0 && (
        <Group title="Collection">
          <div className="space-y-3">
            {collections.map((g) => (
              <div key={g.id}>
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-dark">{g.title}</p>
                <ul>{g.options.map((o) => checkRow('collections', o, filters.collections.includes(o.key)))}</ul>
              </div>
            ))}
          </div>
        </Group>
      )}
      {colours.length > 0 && (
        <Group title="Colour">
          <ul>
            {colours.map((o) => {
              const selected = filters.colours.includes(o.key);
              return (
                <li key={o.key}>
                  <label className={`flex items-center gap-3 py-1.5 text-sm ${o.count === 0 && !selected ? 'opacity-40' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={o.count === 0 && !selected}
                      onChange={() => onToggle('colours', o.key)}
                      className="sr-only peer"
                    />
                    <span
                      className="h-5 w-5 shrink-0 rounded-full border border-black/15 ring-offset-2 ring-offset-white peer-checked:ring-2 peer-checked:ring-burgundy peer-focus-visible:ring-2 peer-focus-visible:ring-gold"
                      style={{ backgroundColor: o.hex }}
                    />
                    <span className={`flex-1 ${selected ? 'font-medium text-burgundy' : 'text-charcoal/85'}`}>{o.label}</span>
                    <span className="text-xs tabular-nums text-charcoal/40">{o.count}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Group>
      )}

      {fabrics.length > 0 && (
        <Group title="Fabric">
          <ul>{fabrics.map((o) => checkRow('fabrics', o, filters.fabrics.includes(o.key)))}</ul>
        </Group>
      )}

      <Group title="Price">
        <div className="flex items-center gap-2">
          <label className="flex-1">
            <span className="sr-only">Minimum price</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder={bounds.max > 0 ? `₹ ${bounds.min.toLocaleString('en-IN')}` : 'Min'}
              value={filters.minPrice}
              onChange={(e) => onPrice('minPrice', e.target.value)}
              className="w-full rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm text-charcoal placeholder:text-charcoal/35 focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold"
            />
          </label>
          <span className="text-charcoal/40">to</span>
          <label className="flex-1">
            <span className="sr-only">Maximum price</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder={bounds.max > 0 ? `₹ ${bounds.max.toLocaleString('en-IN')}` : 'Max'}
              value={filters.maxPrice}
              onChange={(e) => onPrice('maxPrice', e.target.value)}
              className="w-full rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm text-charcoal placeholder:text-charcoal/35 focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold"
            />
          </label>
        </div>
        {bounds.max > bounds.min && (
          <p className="mt-2 text-xs text-charcoal/45">
            {formatINR(bounds.min)} to {formatINR(bounds.max)}
          </p>
        )}
      </Group>

      <Group title="Availability">
        <label className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
          <input type="checkbox" checked={filters.inStockOnly} onChange={(e) => onStock(e.target.checked)} className="h-4 w-4 cursor-pointer rounded border-gold/50 accent-burgundy" />
          <span className="flex-1 text-charcoal/85">In stock only</span>
          <span className="text-xs tabular-nums text-charcoal/40">{stockCount}</span>
        </label>
      </Group>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export interface CatalogPageProps {
  /** Every product that belongs on this page, before the visitor's filters. */
  products: Product[];
  breadcrumb: string;
  eyebrow?: string;
  title: React.ReactNode;
  description: string;
  /** Heading above the sub-category list in the sidebar. */
  categoryHeading?: string;
  /** Turns a stored sub-category value into display text. */
  categoryLabel?: (value: string) => string;
  /** Categories always listed in the sidebar, in this order, even when no product uses them yet. */
  knownCategories?: readonly string[];
  /** Sub-category to pre-select (for deep links such as the footer). */
  initialCategory?: string;
  /** Shown in place of the grid when the page has no products at all. */
  emptyState: React.ReactNode;
  renderCard: (p: Product) => React.ReactNode;
  onHome: () => void;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  products,
  breadcrumb,
  eyebrow,
  title,
  description,
  categoryHeading = 'Category',
  categoryLabel = (v) => v,
  knownCategories = [],
  initialCategory,
  emptyState,
  renderCard,
  onHome,
}) => {
  const [filters, setFilters] = useState<Filters>(() => ({ ...EMPTY_FILTERS, categories: initialCategory ? [initialCategory] : [] }));
  const [sort, setSort] = useState<SortKey>('featured');
  // Roomy = one big column on phones, dense = two columns (the usual phone shop layout).
  const [dense, setDense] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  /* ----- facet options, built from the page's own products ----- */
  const bounds = useMemo(() => {
    const prices = products.map((p) => p.price);
    return { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 };
  }, [products]);

  const catOptions = useMemo<Option[]>(() => {
    const present = [...new Set(products.map((p) => p.subCategory).filter(Boolean) as string[])];
    const extras = present.filter((k) => !knownCategories.includes(k)).sort((a, b) => a.localeCompare(b));
    return [...knownCategories, ...extras].map((k) => ({
      key: k,
      label: categoryLabel(k),
      count: products.filter((p) => p.subCategory === k && matches(p, filters, 'categories')).length,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, filters, knownCategories]);
  const collectionGroups = useMemo(
    () =>
      COLLECTION_GROUPS.map((g) => ({
        id: g.id,
        title: g.title,
        options: g.items
          .filter((item) => products.some((p) => p.collections.includes(item.slug)))
          .map((item) => ({
            key: item.slug,
            label: item.name,
            count: products.filter((p) => p.collections.includes(item.slug) && matches(p, filters, 'collections')).length,
          })),
      })).filter((g) => g.options.length > 0),
    [products, filters],
  );

  const fabricOptions = useMemo<Option[]>(() => {
    const labels = new Map<string, string>();
    products.forEach((p) => {
      const k = norm(p.fabric || '');
      if (k && !labels.has(k)) labels.set(k, p.fabric.trim());
    });
    return [...labels.entries()]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([k, label]) => ({ key: k, label, count: products.filter((p) => norm(p.fabric || '') === k && matches(p, filters, 'fabrics')).length }));
  }, [products, filters]);

  const colourOptions = useMemo<Option[]>(
    () =>
      COLOUR_FAMILIES.map((c) => ({
        key: c.key,
        label: c.label,
        hex: c.hex,
        count: products.filter((p) => coloursOf(p).has(c.key) && matches(p, filters, 'colours')).length,
      })),
    [products, filters],
  );
  const stockCount = useMemo(() => products.filter((p) => p.inStock && matches(p, filters, 'stock')).length, [products, filters]);

  const visible = useMemo(() => sortProducts(products.filter((p) => matches(p, filters)), sort), [products, filters, sort]);

  /* ----- handlers ----- */
  const toggle = (facet: ListFacet, key: string) =>
    setFilters((f) => ({ ...f, [facet]: f[facet].includes(key) ? f[facet].filter((k) => k !== key) : [...f[facet], key] }));
  const setPrice = (which: 'minPrice' | 'maxPrice', value: string) => setFilters((f) => ({ ...f, [which]: value }));
  const setStock = (v: boolean) => setFilters((f) => ({ ...f, inStockOnly: v }));
  const clearAll = () => setFilters(EMPTY_FILTERS);

  const chips: Array<{ id: string; label: string; remove: () => void }> = [
    ...filters.categories.map((k) => ({ id: 'c' + k, label: categoryLabel(k), remove: () => toggle('categories', k) })),
    ...filters.colours.map((k) => ({ id: 'l' + k, label: colourOptions.find((o) => o.key === k)?.label || k, remove: () => toggle('colours', k) })),
    ...filters.collections.map((k) => ({
      id: 'k' + k,
      label: collectionGroups.flatMap((g) => g.options).find((o) => o.key === k)?.label || k,
      remove: () => toggle('collections', k),
    })),
    ...filters.fabrics.map((k) => ({ id: 'f' + k, label: fabricOptions.find((o) => o.key === k)?.label || k, remove: () => toggle('fabrics', k) })),
    ...(filters.minPrice || filters.maxPrice
      ? [
          {
            id: 'price',
            label: `${filters.minPrice ? formatINR(Number(filters.minPrice)) : 'Any'} to ${filters.maxPrice ? formatINR(Number(filters.maxPrice)) : 'Any'}`,
            remove: () => setFilters((f) => ({ ...f, minPrice: '', maxPrice: '' })),
          },
        ]
      : []),
    ...(filters.inStockOnly ? [{ id: 'stock', label: 'In stock only', remove: () => setStock(false) }] : []),
  ];

  /* ----- mobile drawer: lock page scroll, focus it, close on Escape ----- */
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawerRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const panel = (
    <FilterPanel
      categoryHeading={categoryHeading}
      categories={catOptions}
      collections={collectionGroups}
      fabrics={fabricOptions}
      colours={colourOptions}
      bounds={bounds}
      filters={filters}
      onToggle={toggle}
      onPrice={setPrice}
      onStock={setStock}
      stockCount={stockCount}
    />
  );

  const gridClass = dense
    ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6'
    : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-7';

  const iconBtn = (active: boolean) =>
    `flex h-10 w-10 items-center justify-center rounded-md border transition-colors cursor-pointer ${
      active ? 'border-burgundy bg-burgundy text-white' : 'border-gold/30 bg-white text-charcoal/60 hover:border-gold hover:text-burgundy'
    }`;

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-12 py-8 lg:py-14 animate-fade-in">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-charcoal/60 mb-6">
        <button onClick={onHome} className="hover:text-burgundy transition-colors cursor-pointer">Home</button>
        <ChevronRight className="w-3 h-3 opacity-40" />
        <span className="text-burgundy font-medium">{breadcrumb}</span>
      </nav>

      {/* Header */}
      <div className="border-b border-gold/30 pb-6 sm:pb-8 mb-6 sm:mb-8">
        {eyebrow && <p className="mb-2 text-[10px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold">{eyebrow}</p>}
        <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#241718] font-normal mb-3 sm:mb-4">{title}</h1>
        <p className="text-charcoal/70 text-sm max-w-2xl leading-relaxed font-light">{description}</p>
      </div>

      {(
        <>
          {/* Toolbar */}
          <div className="mb-5 flex items-stretch gap-2 lg:items-center lg:justify-between lg:border-b lg:border-gold/20 lg:pb-4">
            {/* Phones and tablets: open the filter drawer */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden flex h-10 flex-1 items-center justify-center gap-2 rounded-md border border-gold/30 bg-white text-[11px] font-semibold uppercase tracking-[0.18em] text-charcoal cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filter{chips.length > 0 && <span className="rounded-full bg-burgundy px-1.5 text-[10px] text-white">{chips.length}</span>}
            </button>

            {/* Card size (desktop: left of the bar) */}
            <div className="hidden lg:flex items-center gap-2" role="group" aria-label="Card size">
              <button type="button" aria-label="Larger cards" aria-pressed={!dense} onClick={() => setDense(false)} className={iconBtn(!dense)}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Smaller cards" aria-pressed={dense} onClick={() => setDense(true)} className={iconBtn(dense)}>
                <Grid3x3 className="h-4 w-4" />
              </button>
            </div>

            <p className="hidden lg:block text-sm text-charcoal/60" aria-live="polite">
              Showing {visible.length} {visible.length === 1 ? 'product' : 'products'}
            </p>

            <div className="relative flex-1 lg:flex-none">
              <label htmlFor="catalog-sort" className="sr-only">Sort by</label>
              <select
                id="catalog-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="max-lg:absolute max-lg:inset-0 max-lg:z-10 max-lg:opacity-0 h-10 w-full appearance-none rounded-md border border-gold/30 bg-white pl-3 pr-9 text-[11px] font-semibold uppercase tracking-[0.14em] text-charcoal cursor-pointer focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold lg:w-56 lg:text-xs"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>{`Sort by: ${s.label}`}</option>
                ))}
              </select>
              <span aria-hidden="true" className="lg:hidden pointer-events-none flex h-10 items-center justify-center gap-1.5 rounded-md border border-gold/30 bg-white px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-charcoal">
 <span className="truncate">{SORTS.find((s) => s.value === sort)?.short}</span>
 <ChevronDown className="h-4 w-4 shrink-0 text-charcoal/50" />
 </span>
 <ChevronDown className="hidden lg:block pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/50" />
            </div>

            {/* Card size (phones and tablets: right of the bar) */}
            <div className="flex lg:hidden items-center gap-2" role="group" aria-label="Card size">
              <button type="button" aria-label="One column" aria-pressed={!dense} onClick={() => setDense(false)} className={iconBtn(!dense)}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Two columns or more" aria-pressed={dense} onClick={() => setDense(true)} className={iconBtn(dense)}>
                <Grid3x3 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <p className="lg:hidden mb-4 text-xs text-charcoal/55" aria-live="polite">
            Showing {visible.length} {visible.length === 1 ? 'product' : 'products'}
          </p>

          {/* Active filter chips */}
          {chips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={c.remove}
                  className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-white px-3 py-1.5 text-xs text-charcoal/80 hover:border-gold hover:text-burgundy cursor-pointer"
                  aria-label={`Remove filter ${c.label}`}
                >
                  {c.label}
                  <X className="h-3 w-3" />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="px-2 py-1.5 text-xs uppercase tracking-wider text-burgundy underline underline-offset-2 cursor-pointer">
                Clear all
              </button>
            </div>
          )}

          <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[280px_minmax(0,1fr)]">
            {/* Sidebar (desktop) */}
            <aside aria-label="Filters" className="hidden lg:block lg:sticky lg:top-36 lg:self-start lg:max-h-[calc(100dvh-10rem)] lg:overflow-y-auto pr-2 border-t border-gold/25">
              {panel}
            </aside>

            {/* Grid */}
            <div>
              {products.length === 0 ? (
                emptyState
              ) : visible.length > 0 ? (
                <div className={`grid ${gridClass}`}>
                  {visible.map((p) => (
                    <React.Fragment key={p.id}>{renderCard(p)}</React.Fragment>
                  ))}
                </div>
              ) : (
                <div className="rounded-3xl border border-gold/30 bg-white/80 px-6 py-14 text-center">
                  <h2 className="font-serif text-2xl text-charcoal mb-2">No products match these filters</h2>
                  <p className="text-sm text-charcoal/60 mb-5">Try removing a filter or widening the price range.</p>
                  <button type="button" onClick={clearAll} className="px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs uppercase tracking-[0.2em] border border-gold/50 cursor-pointer">
                    Clear all filters
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Filter drawer (phones and tablets) */}
          {drawerOpen && (
            <div className="lg:hidden fixed inset-0 z-50 flex">
              <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
              <div
                ref={drawerRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label="Filters"
                className="relative flex h-[100dvh] w-[min(22rem,90vw)] flex-col bg-[#FAF7F2] shadow-2xl outline-none animate-slide-left"
              >
                <div className="flex items-center justify-between border-b border-gold/30 px-5 py-4">
                  <h2 className="font-serif text-2xl text-charcoal">Filters</h2>
                  <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close filters" className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/30 bg-white cursor-pointer">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain px-5">{panel}</div>
                <div className="flex gap-3 border-t border-gold/30 bg-white/90 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  <button type="button" onClick={clearAll} disabled={chips.length === 0} className="h-11 flex-1 rounded-full border border-gold/40 bg-white text-xs uppercase tracking-[0.16em] text-charcoal disabled:opacity-40 cursor-pointer">
                    Clear all
                  </button>
                  <button type="button" onClick={() => setDrawerOpen(false)} className="h-11 flex-[1.4] rounded-full border border-gold/50 bg-burgundy text-xs font-medium uppercase tracking-[0.16em] text-[#FAF6F0] cursor-pointer">
                    Show {visible.length} {visible.length === 1 ? 'product' : 'products'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
