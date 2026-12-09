import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { Product } from '../types';
import { COLLECTION_GROUPS } from '../lib/collections';

interface CollectionsIndexProps {
  products: Product[];
  onOpen: (slug: string) => void;
  onHome: () => void;
}

/** Landing page listing every collection, with how many pieces each one holds. */
export const CollectionsIndex: React.FC<CollectionsIndexProps> = ({ products, onOpen, onHome }) => {
  const count = (slug: string) => products.filter((p) => p.collections.includes(slug)).length;

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-12 py-8 lg:py-14 animate-fade-in">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-charcoal/60 mb-6">
        <button onClick={onHome} className="hover:text-burgundy transition-colors cursor-pointer">Home</button>
        <ChevronRight className="w-3 h-3 opacity-40" />
        <span className="text-burgundy font-medium">Collections</span>
      </nav>

      <div className="border-b border-gold/30 pb-6 sm:pb-8 mb-10">
        <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#241718] font-normal mb-3 sm:mb-4">
          Shop by <span className="italic gold-metallic-text font-serif font-light">Collection</span>
        </h1>
        <p className="text-charcoal/70 text-sm max-w-2xl leading-relaxed font-light">
          Find a saree by the craft behind it, the mood you are in, the season, or the occasion you are dressing for.
        </p>
      </div>

      <div className="space-y-14">
        {COLLECTION_GROUPS.map((g) => (
          <div key={g.id} id={`group-${g.id}`}>
            <div className="mb-5">
              <h2 className="font-serif text-3xl text-[#241718]">{g.title}</h2>
              <p className="mt-1 text-sm italic text-charcoal/55">{g.tagline}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {g.items.map((item) => {
                const n = count(item.slug);
                return (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => onOpen(item.slug)}
                    className="group flex h-full cursor-pointer flex-col rounded-2xl border border-gold/30 bg-white p-5 text-left shadow-[0_2px_12px_-6px_rgba(67,23,29,0.15)] transition-all duration-300 hover:-translate-y-0.5 hover:border-gold hover:shadow-[0_16px_32px_-16px_rgba(67,23,29,0.3)] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  >
                    <span className="font-serif text-xl font-semibold leading-snug text-burgundy-900 transition-colors group-hover:text-burgundy-600">{item.name}</span>
                    <span className="mt-1.5 flex-1 text-[13px] leading-relaxed text-charcoal/65">{item.description}</span>
                    <span className="mt-4 flex items-center justify-between border-t border-gold/20 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-dark">
                      {n > 0 ? `${n} ${n === 1 ? 'piece' : 'pieces'}` : 'Coming soon'}
                      <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
