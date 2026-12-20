import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Heart, ShoppingBag, Sparkles, Truck, ShieldCheck, Gift, Bell } from 'lucide-react';
import type { Product } from '../types';
import { CompleteLook } from './CompleteLook';
import { COUNTRY_OF_ORIGIN, REGISTERED_ADDRESS, SELLER_NAME } from '../lib/company';
import { SHIPPING_SUMMARY } from '../lib/checkout';

interface ProductPageProps {
  product: Product;
  selectedShadeIndex: number;
  onSelectShade: (index: number) => void;
  isFavorite: boolean;
  onToggleFavorite: (e: React.MouseEvent) => void;
  onAddToCart: () => void;
  onNotify: () => void;
  onNavigate: (page: 'home' | 'sarees' | 'blouses' | 'bestsellers' | 'new-arrivals') => void;
  /** Other products to suggest, already filtered and limited by the caller. */
  related: Product[];
  renderRelatedCard: (p: Product) => React.ReactNode;
}

const SWIPE_PX = 40;

export const ProductPage: React.FC<ProductPageProps> = ({
  product,
  selectedShadeIndex,
  onSelectShade,
  isFavorite,
  onToggleFavorite,
  onAddToCart,
  onNotify,
  onNavigate,
  related,
  renderRelatedCard,
}) => {
  const gallery = product.images;
  const [idx, setIdx] = useState(0);
  const active = gallery[Math.min(idx, Math.max(gallery.length - 1, 0))];
  const isOut = product.inStock === false;
  const touchX = useRef<number | null>(null);

  const go = (delta: number) => {
    if (gallery.length < 2) return;
    setIdx((i) => (i + delta + gallery.length) % gallery.length);
  };

  // Left / right arrow keys move through the photos.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gallery.length]);

  const categoryPage = product.category === 'blouses' ? 'blouses' : 'sarees';
  const categoryLabel = product.category === 'blouses' ? 'Blouses' : 'Sarees';

  const specs: Array<[string, string]> = [
    ...(product.fabric?.trim() ? ([['Fabric', product.fabric.trim()]] as Array<[string, string]>) : []),
    ...(product.weaveType ? ([['Weave', product.weaveType]] as Array<[string, string]>) : []),
    ...(product.subCategory ? ([['Type', product.subCategory]] as Array<[string, string]>) : []),
    ...(product.category === 'sarees' ? ([['Size & dimensions', 'Free size']] as Array<[string, string]>) : []),
  ];

  const actionLabel = isOut ? 'Notify When Available' : 'Add to Bag';
  const ActionIcon = isOut ? Bell : ShoppingBag;
  const onAction = isOut ? onNotify : onAddToCart;

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-12 pt-6 pb-28 md:pb-16 lg:pt-10 animate-fade-in" data-purpose="product-page">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs uppercase tracking-[0.18em] text-charcoal/60 mb-6">
        <button onClick={() => onNavigate('home')} className="hover:text-burgundy transition-colors cursor-pointer">Home</button>
        <ChevronRight className="w-3 h-3 opacity-40" />
        <button onClick={() => onNavigate(categoryPage)} className="hover:text-burgundy transition-colors cursor-pointer">{categoryLabel}</button>
        <ChevronRight className="w-3 h-3 opacity-40" />
        <span className="text-burgundy font-medium truncate max-w-[50vw] normal-case tracking-normal capitalize">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Gallery */}
        <div className="lg:col-span-6">
          <div className="lg:sticky lg:top-40 flex flex-col-reverse lg:flex-row lg:justify-center gap-3 lg:gap-4">
            {gallery.length > 1 && (
              <div
                className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto lg:max-h-[min(calc(100dvh-15rem),600px)] pb-1 lg:pb-0 scrollbar-none lg:w-20 shrink-0"
                role="tablist"
                aria-label="Product photos"
              >
                {gallery.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    role="tab"
                    aria-selected={i === idx}
                    aria-label={`Show photo ${i + 1}`}
                    onClick={() => setIdx(i)}
                    className={`relative shrink-0 w-16 h-20 lg:w-20 lg:h-24 overflow-hidden rounded-lg border-2 transition-all cursor-pointer ${
                      i === idx ? 'border-gold shadow-sm' : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img.thumbUrl || img.url} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                  </button>
                ))}
              </div>
            )}

            <div
              className="relative aspect-[3/4] w-full max-w-[420px] mx-auto lg:mx-0 lg:w-auto lg:max-w-none lg:h-[min(calc(100dvh-15rem),600px)] lg:min-h-[300px] overflow-hidden rounded-2xl border border-gold/30 bg-[#EFE9E0] shadow-[0_10px_40px_-18px_rgba(67,23,29,0.35)] touch-pan-y"
              onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => {
                if (touchX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchX.current;
                touchX.current = null;
                if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
              }}
            >
              {active ? (
                <img
                  key={active.id}
                  src={active.url}
                  alt={`${product.alt || product.name}${gallery.length > 1 ? ` (${idx + 1} of ${gallery.length})` : ''}`}
                  className={`absolute inset-0 h-full w-full object-cover object-top animate-fade-in ${isOut ? 'saturate-50' : ''}`}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-[#FAF7F2] to-[#ECE4D8]">
                  <div className="w-16 h-16 rounded-full bg-gold/15 border border-gold/40 flex items-center justify-center mb-3">
                    <Sparkles className="w-7 h-7 text-gold" />
                  </div>
                  <h4 className="font-serif text-lg text-charcoal font-medium capitalize">{product.name}</h4>
                  <span className="text-[10px] uppercase tracking-widest text-charcoal/40 mt-1">Photo coming soon</span>
                </div>
              )}

              {gallery.length > 1 && (
                <>
                  <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/85 backdrop-blur-sm border border-gold/30 flex items-center justify-center text-burgundy hover:bg-white transition-colors cursor-pointer">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button type="button" onClick={() => go(1)} aria-label="Next photo" className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/85 backdrop-blur-sm border border-gold/30 flex items-center justify-center text-burgundy hover:bg-white transition-colors cursor-pointer">
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="absolute bottom-4 right-4 z-10 rounded-full bg-black/45 backdrop-blur-sm px-3 py-1 text-[11px] tracking-widest text-white">
                    {idx + 1} / {gallery.length}
                  </span>
                </>
              )}

              {(isOut || product.isBestseller || product.tag) && (
                <span className={`absolute left-0 top-5 z-10 py-1.5 pl-4 pr-5 text-[10px] font-medium uppercase tracking-[0.24em] ${isOut ? 'bg-charcoal/90 text-white' : 'bg-burgundy-900/90 text-gold-light'}`}>
                  {isOut ? 'Out of Stock' : product.tag || 'Bestseller'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Details */}
        <div className="lg:col-span-6 flex flex-col">
          <div className="flex items-center gap-1.5 mb-2">
            <span className="text-[10px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold">
              {product.subCategory || product.fabric || 'Authentic Banarasi Silk'}
            </span>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl text-[#241718] font-normal capitalize leading-[1.05] mb-4">{product.name}</h1>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-5">
            <span className="font-serif text-3xl font-medium gold-metallic-text">{product.priceFormatted}</span>
            <span className="text-xs text-charcoal/50 tracking-wide">Inclusive of all taxes</span>
          </div>

          {isOut ? (
            <div className="flex items-center gap-2 p-3 mb-5 bg-amber-50/90 rounded-xl border border-amber-300 text-amber-900 text-xs">
              <Clock className="w-4 h-4 text-amber-700 shrink-0" />
              <div>
                <p className="font-semibold text-amber-950">Currently out of stock</p>
                <p className="text-[11px] text-amber-800">{product.availabilityNote || 'Will be available soon'}</p>
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2 mb-5 text-xs text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              In stock{product.availabilityNote ? ` · ${product.availabilityNote}` : ''}
            </p>
          )}

          {product.description && (
            <p className="text-sm text-charcoal/75 leading-relaxed font-light mb-6 whitespace-pre-line">{product.description}</p>
          )}

          {/* Colours */}
          {product.shades.length > 0 && (
            <div className="mb-6">
              <span className="text-[10px] uppercase tracking-[0.18em] text-charcoal/70 font-medium block mb-2.5">
                Colour: <span className="text-burgundy normal-case tracking-normal text-xs">{product.shadeLabels[selectedShadeIndex]}</span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {product.shades.map((hex, i) => {
                  const current = selectedShadeIndex === i;
                  return (
                    <button
                      key={`${i}-${hex}`}
                      type="button"
                      onClick={() => onSelectShade(i)}
                      aria-pressed={current}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-sans transition-all cursor-pointer ${
                        current ? 'border-gold bg-white shadow-xs font-medium text-burgundy' : 'border-gold/30 text-charcoal/70 hover:border-gold'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: hex }} />
                      <span>{product.shadeLabels[i]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Actions (desktop/tablet; phones get the sticky bar below) */}
          <div className="hidden md:flex items-center gap-3 mb-8">
            <button
              type="button"
              onClick={onAction}
              className="flex-1 py-4 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.22em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.45)] border border-gold/50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <ActionIcon className="w-4 h-4 text-gold-light" />
              <span>{actionLabel}</span>
            </button>
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-pressed={isFavorite}
              aria-label={isFavorite ? 'Remove from wishlist' : 'Add to wishlist'}
              className="w-14 h-14 rounded-full border border-gold/40 bg-white flex items-center justify-center text-charcoal/70 hover:text-burgundy hover:border-gold transition-colors cursor-pointer"
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-burgundy text-burgundy' : ''}`} strokeWidth={1.6} />
            </button>
          </div>

          {/* Specs */}
          <dl className="border-y border-gold/30 divide-y divide-gold/15 text-sm mb-6">
            {specs.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3">
                <dt className="text-charcoal/50">{k}</dt>
                <dd className="font-medium text-charcoal text-right">{v}</dd>
              </div>
            ))}
          </dl>

          {/* Reassurance */}
          <ul className="space-y-3 text-xs text-charcoal/70">
            <li className="flex items-start gap-3"><Truck className="w-4 h-4 mt-0.5 text-gold-dark shrink-0" /><span>{SHIPPING_SUMMARY}</span></li>
            <li className="flex items-start gap-3"><Gift className="w-4 h-4 mt-0.5 text-gold-dark shrink-0" /><span>Free fall and pico, with optional gift box and personal note at checkout.</span></li>
            <li className="flex items-start gap-3"><ShieldCheck className="w-4 h-4 mt-0.5 text-gold-dark shrink-0" /><span>Easy returns and exchanges within 7 days of delivery. <a href="#returns" className="text-burgundy underline underline-offset-2">Read the policy</a></span></li>
          </ul>

          {/* Manufacturing information */}
          <div className="mt-6 rounded-xl border border-gold/25 bg-white/60 p-4">
            <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-dark">Manufacturing information</h2>
            <dl className="space-y-1.5 text-xs text-charcoal/75">
              <div className="flex gap-3"><dt className="w-40 shrink-0 text-charcoal/50">Country of origin</dt><dd>{COUNTRY_OF_ORIGIN}</dd></div>
              <div className="flex gap-3"><dt className="w-40 shrink-0 text-charcoal/50">Manufactured &amp; packed by</dt><dd>{SELLER_NAME}</dd></div>
              <div className="flex gap-3"><dt className="w-40 shrink-0 text-charcoal/50">Registered address</dt><dd>{REGISTERED_ADDRESS}</dd></div>
            </dl>
          </div>

          {product.category === 'sarees' && <CompleteLook product={product} />}
        </div>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <div className="mt-16 lg:mt-24 pt-10 border-t border-gold/30">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] tracking-[0.3em] uppercase text-gold-dark font-sans font-semibold">You may also like</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#241718] font-normal mb-8">More from the collection</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7 lg:gap-8">
            {related.map((p) => (
              <React.Fragment key={p.id}>{renderRelatedCard(p)}</React.Fragment>
            ))}
          </div>
        </div>
      )}

      {/* Sticky buy bar for phones */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-gold/30 bg-[#FAF7F2]/95 backdrop-blur-md px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="min-w-0">
          <p className="font-serif text-xl font-medium text-burgundy leading-none">{product.priceFormatted}</p>
          <p className="mt-1 truncate text-[10px] uppercase tracking-wider text-charcoal/50 capitalize">{product.name}</p>
        </div>
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? 'Remove from wishlist' : 'Add to wishlist'}
          className="ml-auto w-11 h-11 shrink-0 rounded-full border border-gold/40 bg-white flex items-center justify-center text-charcoal/70 cursor-pointer"
        >
          <Heart className={`w-5 h-5 ${isFavorite ? 'fill-burgundy text-burgundy' : ''}`} strokeWidth={1.6} />
        </button>
        <button
          type="button"
          onClick={onAction}
          className="shrink-0 px-5 h-11 bg-burgundy text-[#FAF6F0] rounded-full text-[11px] font-medium tracking-[0.16em] uppercase border border-gold/50 flex items-center gap-2 cursor-pointer"
        >
          <ActionIcon className="w-4 h-4 text-gold-light" />
          <span>{isOut ? 'Notify Me' : 'Add to Bag'}</span>
        </button>
      </div>
    </section>
  );
};
