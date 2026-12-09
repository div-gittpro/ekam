import React from 'react';
import { Product } from '../types';
import { Heart, Clock, Sparkles, ShoppingBag, Bell, Images } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  selectedShadeIndex: number;
  onSelectShade: (shadeIndex: number) => void;
  isFavorite: boolean;
  onToggleFavorite: (e: React.MouseEvent) => void;
  onQuickView: () => void;
  /** Adds the product (in the selected shade) to the bag. */
  onAddToCart?: () => void;
  subCategoryLabel?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  selectedShadeIndex,
  onSelectShade,
  isFavorite,
  onToggleFavorite,
  onQuickView,
  onAddToCart,
  subCategoryLabel
}) => {
  const isOutOfStock = product.inStock === false;
  const hasShades = product.shades.length > 0;
  const showDescription = !!product.description && product.description.trim().toLowerCase() !== (product.name || '').trim().toLowerCase();

  const categoryLabel =
    subCategoryLabel || product.subCategory || product.fabric || (product.category === 'blouses' ? 'Blouse' : 'Saree');

  const secondImage = product.images[1]?.thumbUrl || product.images[1]?.url || '';

  const badge = product.tag || (product.isBestseller ? 'Bestseller' : null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onQuickView();
    }
  };

  const handlePrimaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Out of stock (or no cart handler): open the detail view instead.
    if (isOutOfStock || !onAddToCart) onQuickView();
    else onAddToCart();
  };

  return (
    <article
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-gold/25 bg-white shadow-[0_2px_12px_-4px_rgba(67,23,29,0.12)] transition-all duration-500 hover:-translate-y-1 hover:border-gold/70 hover:shadow-[0_22px_44px_-18px_rgba(67,23,29,0.35)] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-4 focus-visible:ring-offset-oatmeal"
      onClick={onQuickView}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label={`${product.name}, ${product.priceFormatted}${isOutOfStock ? ', out of stock' : ''}. Open quick view`}
    >
      {/* Image */}
      <div className="relative aspect-[1/1] overflow-hidden bg-oatmeal-200">
        {product.imageThumb ? (
          <img
            src={product.imageThumb}
            alt={product.alt || product.name}
            loading="lazy"
            decoding="async"
            className={`h-full w-full object-cover object-top transition-transform duration-[1200ms] ease-out group-hover:scale-105 ${
              isOutOfStock ? 'opacity-80 saturate-50' : ''
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-oatmeal-50 to-oatmeal-200 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <Sparkles className="h-5 w-5 text-gold" />
            </div>
            <span className="line-clamp-2 font-serif text-base text-charcoal/80">{product.name || 'Handloom Piece'}</span>
          </div>
        )}

        {/* Second photo fades in on hover (desktop) */}
        {secondImage && (
          <img
            src={secondImage}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-top opacity-0 transition-opacity duration-500 group-hover:opacity-100 ${
              isOutOfStock ? 'saturate-50' : ''
            }`}
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/35 to-transparent" />

        {product.images.length > 1 && (
          <span className="pointer-events-none absolute bottom-2 right-2 sm:bottom-3 sm:right-3 flex items-center gap-1 rounded-full bg-black/45 px-2 py-1 text-[10px] font-medium tracking-wider text-white backdrop-blur-sm">
            <Images className="h-3 w-3" />
            {product.images.length}
          </span>
        )}

        {/* Wishlist */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(e);
          }}
          aria-label={isFavorite ? 'Remove from wishlist' : 'Add to wishlist'}
          aria-pressed={isFavorite}
          className="absolute right-2 top-2 sm:right-3 sm:top-3 z-10 flex h-8 w-8 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-full bg-white/90 text-charcoal/70 shadow-sm backdrop-blur-sm transition hover:scale-105 hover:text-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <Heart className={`h-4 w-4 transition-colors ${isFavorite ? 'fill-burgundy text-burgundy' : ''}`} strokeWidth={1.6} />
        </button>

        {/* Badge pill, bottom-left over the image */}
        {(badge || isOutOfStock) && (
          <span
            className={`absolute bottom-2 left-2 sm:bottom-3 sm:left-3 rounded-full px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[8.5px] sm:text-[9.5px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.18em] shadow-md ${
              isOutOfStock
                ? 'bg-charcoal/90 text-white'
                : 'border border-gold-light/70 bg-gradient-to-b from-gold-light to-gold text-burgundy-900'
            }`}
          >
            {isOutOfStock ? 'Out of Stock' : badge}
          </span>
        )}
      </div>


      {/* Details (compact) */}
      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2.5 sm:px-4 sm:pb-4 sm:pt-3">
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-1.5 text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.2em] text-gold-dark">
              <span className="truncate">{categoryLabel}</span>
          </p>

          {hasShades && (
            <div className="flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              {product.shades.map((hex, sIdx) => {
                const active = selectedShadeIndex === sIdx;
                return (
                  <button
                    key={`${sIdx}-${hex}`}
                    type="button"
                    onClick={() => onSelectShade(sIdx)}
                    title={product.shadeLabels[sIdx]}
                    aria-label={`Colour: ${product.shadeLabels[sIdx] || hex}`}
                    aria-pressed={active}
                    className={`h-5 w-5 sm:h-3.5 sm:w-3.5 cursor-pointer rounded-full ring-offset-2 ring-offset-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                      active ? 'ring-1 ring-gold-dark' : 'ring-1 ring-charcoal/10 hover:ring-gold/60'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          )}
        </div>

        <h3 className="line-clamp-1 font-serif text-[1.05rem] sm:text-[1.3rem] font-semibold capitalize leading-tight text-burgundy-900 transition-colors duration-300 group-hover:text-burgundy-600">
          {product.name}
        </h3>

        {showDescription && (
          <p className="line-clamp-1 font-sans text-[12px] text-charcoal/60">{product.description}</p>
        )}

        {isOutOfStock && (
          <div className="flex items-center gap-1.5 text-[11px] text-amber-800">
            <Clock className="h-3 w-3 shrink-0" />
            <span className="truncate font-medium">{product.availabilityNote || 'Available soon'}</span>
          </div>
        )}

        {/* Price + action on one row */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-gold/20 pt-3">
          <span className="font-serif text-[1.1rem] sm:text-[1.35rem] font-semibold leading-none tabular-nums text-burgundy">
            {product.priceFormatted}
          </span>
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-gold/50 bg-burgundy px-3 sm:px-4 py-2 text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.18em] text-oatmeal-50 transition-colors duration-300 hover:bg-burgundy-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
          >
            {isOutOfStock ? <Bell className="h-3 w-3 text-gold-light" /> : <ShoppingBag className="h-3 w-3 text-gold-light" />}
            {isOutOfStock ? 'Notify Me' : 'Add to Bag'}
          </button>
        </div>
      </div>
    </article>
  );
};
