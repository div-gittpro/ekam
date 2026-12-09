import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { Product } from '../types';

interface EkaahPageProps {
  products: Product[];
  onOpen: (p: Product) => void;
  onBrowseSarees: () => void;
}

const delay = (i: number) => ({ ['--d' as string]: `${Math.min(i, 8) * 0.09 + 0.15}s` }) as React.CSSProperties;

/** "Ekaah - Uniquely You": a darker, quieter, more editorial presentation of the Ekaah range. */
export const EkaahPage: React.FC<EkaahPageProps> = ({ products, onOpen, onBrowseSarees }) => (
  <section
    aria-labelledby="ekaah-title"
    className="relative isolate overflow-hidden bg-[#160608] text-[#EFE4D2] animate-fade-in"
    data-purpose="ekaah-page"
  >
    {/* Light pooling from above, and a faint gold frame */}
    <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_45%_at_50%_0%,rgba(197,155,75,0.22),transparent_70%)]" />
    <div className="pointer-events-none absolute inset-3 -z-10 border border-gold/15 sm:inset-5 lg:inset-8" />

    {/* Hero */}
    <div className="mx-auto max-w-[1100px] px-6 pb-16 pt-20 text-center sm:pt-28 lg:pb-24 lg:pt-36">
      <p className="ekaah-rise text-[10px] font-medium uppercase tracking-[0.5em] text-gold sm:text-[11px]" style={delay(0)}>
        The Ekaah Edit
      </p>
      <h1
        id="ekaah-title"
        className="ekaah-rise gold-luminous-text mt-6 font-serif text-[3.4rem] font-light uppercase leading-none tracking-[0.28em] sm:text-7xl sm:tracking-[0.36em] lg:text-[8rem]"
        style={delay(1)}
      >
        Ekaah
      </h1>
      <p className="ekaah-rise mt-5 font-serif text-2xl font-light italic tracking-wide text-gold-light sm:text-3xl" style={delay(2)}>
        Uniquely You
      </p>
      <div className="ekaah-line mx-auto mt-10 h-px w-40 bg-gradient-to-r from-transparent via-gold to-transparent sm:w-64" />
      <p className="ekaah-rise mx-auto mt-10 max-w-xl text-sm font-light leading-[1.9] text-[#EFE4D2]/70 sm:text-base" style={delay(4)}>
        A considered selection of sarees for the woman who dresses to be herself. Each piece is chosen for its character, and worn the way only you would wear it.
      </p>
    </div>

    {/* Pieces */}
    <div className="mx-auto max-w-[1400px] px-6 pb-24 lg:px-12 lg:pb-32">
      <div className="mb-12 flex items-center gap-5">
        <span className="h-px flex-1 bg-gold/25" />
        <span className="text-[10px] font-medium uppercase tracking-[0.4em] text-gold/80">
          {products.length > 0 ? `${products.length} ${products.length === 1 ? 'piece' : 'pieces'}` : 'The collection'}
        </span>
        <span className="h-px flex-1 bg-gold/25" />
      </div>

      {products.length > 0 ? (
        <ul className="grid grid-cols-1 gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-12">
          {products.map((p, i) => {
            const img = p.imageThumb || p.image;
            const out = p.inStock === false;
            return (
              <li key={p.id} className="ekaah-rise" style={delay(i)}>
                <button
                  type="button"
                  onClick={() => onOpen(p)}
                  aria-label={`${p.name}, ${p.priceFormatted}${out ? ', currently unavailable' : ''}`}
                  className="group block w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-4 focus-visible:ring-offset-[#160608]"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#2A0D11]">
                    {img ? (
                      <img
                        src={img}
                        alt={p.alt || p.name}
                        loading="lazy"
                        decoding="async"
                        className={`h-full w-full object-cover object-top transition-transform duration-[1600ms] ease-out group-hover:scale-[1.05] ${out ? 'opacity-70 saturate-50' : ''}`}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center font-serif text-lg capitalize text-gold/60">{p.name}</div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160608]/55 via-transparent to-transparent opacity-70 transition-opacity duration-700 group-hover:opacity-30" />
                    <div className="pointer-events-none absolute inset-4 border border-gold-light/0 transition-all duration-700 group-hover:inset-5 group-hover:border-gold-light/70" />
                  </div>

                  <div className="px-1 pt-6 text-center">
                    <h2 className="font-serif text-2xl font-light capitalize tracking-wide text-[#F4EBDD] transition-colors duration-500 group-hover:text-gold-light">{p.name}</h2>
                    <div className="mx-auto my-4 h-px w-10 bg-gold/50 transition-all duration-700 group-hover:w-20" />
                    <p className="font-serif text-xl tabular-nums tracking-wider text-gold">{p.priceFormatted}</p>
                    {out && <p className="mt-2 text-[10px] uppercase tracking-[0.3em] text-[#EFE4D2]/45">Currently unavailable</p>}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="ekaah-rise mx-auto max-w-md py-10 text-center" style={delay(5)}>
          <p className="font-serif text-3xl font-light text-[#F4EBDD]">Being curated</p>
          <p className="mt-4 text-sm font-light leading-relaxed text-[#EFE4D2]/60">
            The Ekaah edit is not ready to be shown yet. Please visit again soon.
          </p>
        </div>
      )}

      <div className="mt-20 text-center">
        <button
          type="button"
          onClick={onBrowseSarees}
          className="inline-flex cursor-pointer items-center gap-3 border border-gold/50 px-8 py-3.5 text-[11px] font-medium uppercase tracking-[0.3em] text-gold-light transition-colors duration-500 hover:bg-gold hover:text-[#160608] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-4 focus-visible:ring-offset-[#160608]"
        >
          Explore all sarees <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  </section>
);
