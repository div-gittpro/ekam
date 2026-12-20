import React, { useEffect, useRef, useState } from 'react';

export interface HeroSlideView {
  id: string;
  src: string;
  alt: string;
  caption?: string;
}

interface HeroSliderProps {
  /** Photos from Admin -> Home banner. Must not be empty (the caller hides the slider instead). */
  slides: HeroSlideView[];
  intervalMs?: number;
}

/**
 * Cross-fading image slider for the home page arch. Advances every
 * `intervalMs`; pauses while hovered or focused and when the tab is hidden;
 * stays still for visitors who prefer reduced motion.
 */
export const HeroSlider: React.FC<HeroSliderProps> = ({ slides, intervalMs = 5000 }) => {
  const list = slides;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const touchX = useRef<number | null>(null);
  const current = Math.max(0, Math.min(index, list.length - 1));

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Restart from the first slide when the list changes (e.g. admin edits).
  const signature = list.map((s) => s.id).join('|');
  useEffect(() => setIndex(0), [signature]);

  useEffect(() => {
    if (list.length < 2 || paused || reduced) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') setIndex((i) => (i + 1) % list.length);
    }, intervalMs);
    return () => window.clearInterval(t);
  }, [list.length, paused, reduced, intervalMs, current]);

  const go = (i: number) => setIndex((i + list.length) % list.length);

  return (
    <div
      className="relative w-full max-w-[340px] sm:max-w-[380px] lg:max-w-[400px] h-[400px] sm:h-[450px] lg:h-[480px] arch-mask overflow-hidden shadow-[0_20px_50px_rgba(197,155,75,0.22)] bg-[#7C2224] border-4 border-[#DFC694] flex flex-col justify-end ring-2 ring-gold/40 ring-offset-4 ring-offset-oatmeal touch-pan-y"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured sarees"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null || list.length < 2) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 40) go(current + (dx < 0 ? 1 : -1));
      }}
    >
      {list.map((s, i) => (
        <img
          key={s.id}
          src={s.src}
          alt={i === current ? s.alt : ''}
          aria-hidden={i !== current}
          loading={i === 0 ? 'eager' : 'lazy'}
          decoding="async"
          className={`absolute inset-0 h-full w-full object-cover object-top transition-[opacity,transform] duration-[1200ms] ease-out ${
            i === current ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.04]'
          }`}
        />
      ))}

      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 via-black/15 to-transparent pointer-events-none" />


      {list.length > 1 && (
        <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2" role="group" aria-label="Choose slide">
          {list.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show slide ${i + 1} of ${list.length}`}
              aria-current={i === current}
              className={`h-1.5 cursor-pointer rounded-full transition-all duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light ${
                i === current ? 'w-6 bg-gold-light' : 'w-1.5 bg-white/60 hover:bg-white'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
