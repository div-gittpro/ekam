import React from 'react';
import { Product } from '../types';
import { Heart, Clock, Sparkles } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  selectedShadeIndex: number;
  onSelectShade: (shadeIndex: number) => void;
  isFavorite: boolean;
  onToggleFavorite: (e: React.MouseEvent) => void;
  onQuickView: () => void;
  subCategoryLabel?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  selectedShadeIndex,
  onSelectShade,
  isFavorite,
  onToggleFavorite,
  onQuickView,
  subCategoryLabel
}) => {
  const isOutOfStock = product.inStock === false;

  return (
    <article 
      className="group flex flex-col cursor-pointer" 
      onClick={onQuickView}
    >
      <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#ECE4D8] p-5 flex flex-col justify-between border border-gold/30 shadow-sm transition-all duration-300 group-hover:shadow-[0_12px_32px_rgba(197,155,75,0.22)] group-hover:border-gold/60">
        <div className="flex justify-between items-start z-10 gap-2">
          {/* Badge: Stock or Product Tag */}
          {isOutOfStock ? (
            <span className="text-[8.5px] tracking-[0.16em] font-semibold uppercase px-2.5 py-1 rounded-full bg-[#3A1418]/90 text-gold-light border border-gold/50 shadow-xs flex items-center gap-1.5 backdrop-blur-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              <span>Out of Stock</span>
            </span>
          ) : (
            <span className={`text-[9px] tracking-[0.2em] font-semibold uppercase px-3 py-1 rounded-full border shadow-xs ${product.tagClass}`}>
              {product.tag}
            </span>
          )}

          <button 
            onClick={onToggleFavorite}
            aria-label="Add to Wishlist" 
            className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-charcoal/70 hover:text-burgundy transition-colors border border-gold/20 cursor-pointer flex-shrink-0"
          >
            <Heart className={`w-3.5 h-3.5 transition-colors ${isFavorite ? 'fill-burgundy text-burgundy' : ''}`} />
          </button>
        </div>

        <div className="absolute inset-0 overflow-hidden bg-[#ECE4D8] flex items-center justify-center">
          {product.image ? (
            <img 
              src={product.image} 
              alt={product.alt || product.name} 
              className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105" 
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#FAF7F2] to-[#ECE4D8]">
              <div className="w-12 h-12 rounded-full bg-gold/15 border border-gold/40 flex items-center justify-center text-gold-dark mb-2">
                <Sparkles className="w-5 h-5 text-gold" />
              </div>
              <span className="font-serif text-sm text-charcoal/80 font-medium line-clamp-2">
                {product.name || 'Pure Silk Piece'}
              </span>
              <span className="text-[9.5px] uppercase tracking-widest text-charcoal/40 mt-1">
                {product.subCategory || product.fabric || 'Handloom'}
              </span>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/60 to-transparent pointer-events-none"></div>
        </div>

        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
          <span className="px-5 py-2.5 rounded-full bg-white/95 text-burgundy text-[10px] tracking-[0.22em] uppercase font-semibold border border-gold/50 shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform">
            {isOutOfStock ? 'View & Notify Me' : 'Quick View'}
          </span>
        </div>

        <div className="z-10 flex items-center justify-between text-[10px] text-white pt-2.5 font-sans tracking-wide">
          <span className="bg-black/50 backdrop-blur-sm px-2.5 py-0.5 rounded-full">
            {product.subCategory || product.fabric || 'Pure Silk'}
          </span>
          {product.isBestseller && (
            <span className="font-medium text-gold-light tracking-widest uppercase bg-burgundy/90 backdrop-blur-sm px-2.5 py-0.5 rounded-full border border-gold/40">
              ★ Bestseller
            </span>
          )}
        </div>
      </div>

      <div className="pt-4 flex flex-col">
        <div className="flex items-baseline justify-between mb-1">
          <h3 className="font-serif text-xl text-charcoal font-normal group-hover:text-burgundy transition-colors">
            {product.name}
          </h3>
          <span className="font-serif text-lg font-medium gold-metallic-text">
            {product.priceFormatted}
          </span>
        </div>

        {/* Out of Stock Availability Note */}
        {isOutOfStock && (
          <div className="my-1 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50/90 border border-amber-300 text-[10px] text-amber-900 font-sans shadow-2xs">
            <Clock className="w-3 h-3 text-amber-700 flex-shrink-0" />
            <span className="font-medium truncate">
              {product.availabilityNote || 'Will be available: Soon'}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between mt-1">
          <span className="text-[11px] text-charcoal/50 font-sans tracking-wide">
            {subCategoryLabel || `GI Certified · ${product.shades.length} shades`}
          </span>
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {product.shades.map((hex, sIdx) => (
              <button
                key={hex}
                onClick={() => onSelectShade(sIdx)}
                title={product.shadeLabels[sIdx]}
                className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer ${selectedShadeIndex === sIdx ? 'border-2 border-gold/70 scale-110 shadow-xs' : 'border border-white shadow-xs'}`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
};
