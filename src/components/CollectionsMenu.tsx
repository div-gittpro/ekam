import React from 'react';
import { ArrowRight } from 'lucide-react';
import { COLLECTION_GROUPS } from '../lib/collections';

interface CollectionsMenuProps {
  onSelect: (slug: string) => void;
  onBrowseAll: () => void;
}

/** Drop-down panel under the header nav listing every collection, grouped. */
export const CollectionsMenu: React.FC<CollectionsMenuProps> = ({ onSelect, onBrowseAll }) => (
  <div
    id="collections-menu"
    role="region"
    aria-label="Shop by collection"
    className="absolute left-0 right-0 top-full z-40 max-h-[72dvh] overflow-y-auto overscroll-contain border-b border-gold/30 bg-oatmeal shadow-[0_24px_40px_-24px_rgba(42,13,17,0.35)] animate-fade-in"
  >
    <div className="mx-auto max-w-[1400px] px-5 py-6 sm:px-6 lg:px-12 lg:py-8">
      <div className="grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
        {COLLECTION_GROUPS.map((g) => (
          <div key={g.id}>
            <p className="font-serif text-xl text-[#241718]">{g.title}</p>
            <p className="mb-3 mt-0.5 text-[11px] italic text-charcoal/50">{g.tagline}</p>
            <ul className="space-y-0.5 border-t border-gold/25 pt-2">
              {g.items.map((item) => (
                <li key={item.slug}>
                  <button
                    type="button"
                    onClick={() => onSelect(item.slug)}
                    className="block w-full cursor-pointer py-1.5 text-left text-sm text-charcoal/80 transition-colors hover:text-burgundy"
                  >
                    {item.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-6 border-t border-gold/25 pt-4">
        <button
          type="button"
          onClick={onBrowseAll}
          className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-burgundy hover:text-gold-dark"
        >
          Browse all collections <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  </div>
);
