import React from 'react';
import { Star, Quote, CheckCircle2 } from 'lucide-react';
import type { CustomerReview } from '../types';

interface ReviewsCarouselProps {
  reviews: CustomerReview[];
}

/** Below this many reviews a looping banner would repeat the same cards on screen, so it stays still. */
const MIN_FOR_MARQUEE = 4;
const SECONDS_PER_CARD = 7;

const ReviewCard: React.FC<{ rev: CustomerReview }> = ({ rev }) => (
  <article className="group relative mr-4 sm:mr-6 flex w-[270px] min-[400px]:w-[300px] shrink-0 flex-col rounded-2xl border border-gold/30 bg-white p-6 shadow-[0_4px_20px_-6px_rgba(67,23,29,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-[0_18px_36px_-14px_rgba(67,23,29,0.3)] sm:w-[380px]">
    <Quote className="pointer-events-none absolute right-5 top-5 h-8 w-8 rotate-180 text-gold/20 transition-colors group-hover:text-gold/40" />

    {/* Author */}
    <div className="mb-4 flex items-center gap-3 pr-10">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-burgundy font-serif text-sm text-gold-light">
        {rev.avatarInitials}
      </div>
      <div className="min-w-0">
        <h4 className="truncate font-serif text-[1.05rem] font-semibold leading-tight text-burgundy-900">{rev.name}</h4>
        <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-dark">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          <span className="truncate">{rev.badge || 'Verified Customer'}</span>
        </p>
      </div>
    </div>

    {/* Rating */}
    <div className="mb-3 flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={`h-3.5 w-3.5 ${i < rev.rating ? 'fill-gold text-gold' : 'text-gold/25'}`} />
      ))}
    </div>

    {/* Quote */}
    <blockquote className="line-clamp-6 font-serif text-[15px] italic leading-relaxed text-charcoal/85" title={rev.quote}>
      “{rev.quote}”
    </blockquote>

    {rev.curatorReply && (
      <p className="mt-3 line-clamp-2 border-l-2 border-gold/40 pl-3 text-xs text-charcoal/65">
        <span className="font-semibold text-gold-dark">EKAM: </span>
        {rev.curatorReply}
      </p>
    )}

    {/* Footer */}
    <div className="mt-auto flex items-end justify-between gap-3 border-t border-gold/20 pt-4 text-[11px] text-charcoal/50">
      <span className="truncate">{[rev.location, rev.date].filter(Boolean).join(' · ')}</span>
      {rev.product && <span className="max-w-[45%] shrink-0 truncate font-serif text-xs font-medium text-burgundy">{rev.product}</span>}
    </div>
  </article>
);

export const ReviewsCarousel: React.FC<ReviewsCarouselProps> = ({ reviews }) => {
  const animated = reviews.length >= MIN_FOR_MARQUEE;
  const duration = `${Math.max(30, reviews.length * SECONDS_PER_CARD)}s`;

  if (!animated) {
    return (
      <div className="-mx-6 flex gap-0 overflow-x-auto px-6 pb-6 pt-2 lg:-mx-12 lg:px-12 [scrollbar-width:none]">
        {reviews.map((rev) => (
          <ReviewCard key={rev.id} rev={rev} />
        ))}
      </div>
    );
  }

  return (
    <div
      className="reviews-marquee-viewport relative -mx-6 overflow-hidden py-4 lg:-mx-12"
      style={{
        maskImage: 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)',
        WebkitMaskImage: 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)',
      }}
      role="region"
      aria-label="Customer reviews. Hover or focus to pause."
    >
      <div className="reviews-marquee-track" style={{ ['--reviews-duration' as string]: duration }}>
        {reviews.map((rev) => (
          <ReviewCard key={rev.id} rev={rev} />
        ))}
        {/* Second copy makes the loop seamless; hidden from assistive tech. */}
        <div className="flex" aria-hidden="true">
          {reviews.map((rev) => (
            <ReviewCard key={`dup-${rev.id}`} rev={rev} />
          ))}
        </div>
      </div>
    </div>
  );
};
