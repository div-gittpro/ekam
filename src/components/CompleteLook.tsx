import React, { useState } from 'react';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import type { Product } from '../types';
import { LOOK_OPTIONS, type LookOptionId } from '../lib/collections';
import { submitLookRequest, storeWhatsAppUrl, validateLook, type LookErrors, type LookRequestInput } from '../services/looks';

const input =
  'w-full rounded-xl border border-gold/40 bg-white px-4 py-2.5 text-sm text-charcoal placeholder:text-charcoal/35 focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold';

/** "Wanna help complete your look?" request form shown under a saree. */
export const CompleteLook: React.FC<{ product: Product }> = ({ product }) => {
  const [items, setItems] = useState<LookOptionId[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [trap, setTrap] = useState(''); // honeypot: real visitors never see or fill this
  const [errors, setErrors] = useState<LookErrors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<LookRequestInput | null>(null);

  const toggle = (id: LookOptionId) =>
    setItems((cur) => {
      if (id === 'surprise') return cur.includes('surprise') ? [] : ['surprise'];
      const without = cur.filter((x) => x !== 'surprise');
      return without.includes(id) ? without.filter((x) => x !== id) : [...without, id];
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setFormError('');
    const payload: LookRequestInput = { productId: product.id, productName: product.name, items, name, phone, email, note };
    const errs = validateLook(payload);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (trap) {
      setSent(payload); // a bot filled the hidden field: pretend it worked, send nothing
      return;
    }
    setBusy(true);
    const res = await submitLookRequest(payload);
    setBusy(false);
    if (!res.ok) return setFormError(res.error);
    setSent(payload);
  };

  const reset = () => {
    setSent(null);
    setItems([]);
    setNote('');
  };

  if (sent) {
    const wa = storeWhatsAppUrl(sent, window.location.href);
    return (
      <section aria-live="polite" className="mt-8 rounded-2xl border border-gold/40 bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" />
          <div>
            <h3 className="font-serif text-2xl text-[#241718]">Thank you, {sent.name.trim().split(' ')[0]}</h3>
            <p className="mt-1 text-sm leading-relaxed text-charcoal/70">
              We have your request for <span className="capitalize">{sent.productName}</span>. Our stylist will get back to you within 24 hours.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {wa && (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-burgundy px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#FAF6F0]"
                >
                  <MessageCircle className="h-4 w-4 text-gold-light" /> Also send on WhatsApp
                </a>
              )}
              <button type="button" onClick={reset} className="cursor-pointer text-xs uppercase tracking-wider text-burgundy underline underline-offset-2">
                Send another request
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="complete-look-title" className="mt-8 rounded-2xl border border-gold/30 bg-white p-5 sm:p-6">
      <h3 id="complete-look-title" className="font-serif text-2xl text-[#241718]">Want help completing your look?</h3>
      <p className="mt-1 text-sm leading-relaxed text-charcoal/65">
        You have chosen <span className="font-medium capitalize text-burgundy">{product.name}</span>. Tell us what you would love to add and our stylist will put the look together.
      </p>

      <form onSubmit={submit} noValidate className="mt-5 space-y-5">
        <fieldset>
          <legend className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-charcoal/70">What would you love to add?</legend>
          <ul className="space-y-1">
            {LOOK_OPTIONS.map((o) => {
              const on = items.includes(o.id);
              return (
                <li key={o.id}>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-oatmeal ${on ? 'text-burgundy' : 'text-charcoal/80'}`}>
                    <input type="checkbox" checked={on} onChange={() => toggle(o.id)} className="h-4 w-4 shrink-0 cursor-pointer rounded border-gold/50 accent-burgundy" />
                    {o.label}
                  </label>
                </li>
              );
            })}
          </ul>
          {errors.items && <p role="alert" className="mt-1 text-xs text-red-700">{errors.items}</p>}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-charcoal/70">Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className={input} aria-invalid={!!errors.name} />
            {errors.name && <span role="alert" className="mt-1 block text-xs text-red-700">{errors.name}</span>}
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-charcoal/70">Phone / WhatsApp</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="+91 98200 00000" className={input} aria-invalid={!!errors.phone} />
            {errors.phone && <span role="alert" className="mt-1 block text-xs text-red-700">{errors.phone}</span>}
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-charcoal/70">Email <span className="normal-case tracking-normal text-charcoal/40">(optional)</span></span>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" maxLength={120} autoComplete="email" className={input} aria-invalid={!!errors.email} />
          {errors.email && <span role="alert" className="mt-1 block text-xs text-red-700">{errors.email}</span>}
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-charcoal/70">Anything we should know? <span className="normal-case tracking-normal text-charcoal/40">(optional)</span></span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="Occasion, budget, colours you like" className={`${input} resize-none`} />
          {errors.note && <span role="alert" className="mt-1 block text-xs text-red-700">{errors.note}</span>}
        </label>

        {/* Honeypot */}
        <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
          <label>Website<input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label>
        </div>

        {formError && (
          <p role="alert" className="rounded-xl border border-burgundy/20 bg-burgundy/5 p-3 text-xs text-burgundy">{formError}</p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full cursor-pointer rounded-full border border-gold/50 bg-burgundy py-3.5 text-xs font-medium uppercase tracking-[0.22em] text-[#FAF6F0] transition-colors hover:bg-[#581720] disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? 'Sending…' : 'Help me complete my look'}
        </button>
      </form>
    </section>
  );
};
