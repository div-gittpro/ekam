import React, { useState } from 'react';
import { ArrowLeft, Banknote, CheckCircle2, ChevronDown, ChevronRight, Lock, MessageCircle, ShoppingBag, Smartphone, Sparkles, Truck } from 'lucide-react';
import type { CartItem } from '../types';
import { formatINR } from '../lib/format';
import {
  buildOrderMessage, EMPTY_DETAILS, FREE_SHIPPING_MIN, INDIAN_STATES, makeOrderRef, orderWhatsAppUrl, shippingFor, SHIPPING_SUMMARY, validateCheckout,
  type BagExtras, type CheckoutDetails, type CheckoutErrors, type PaymentMode,
} from '../lib/checkout';
import { recordOrder } from '../services/orders';

interface CheckoutPageProps {
  cart: CartItem[];
  extras: BagExtras;
  onEditBag: () => void;
  onContinueShopping: () => void;
  onHome: () => void;
  /** Called once the order has been handed to WhatsApp, so the bag can be emptied. */
  onPlaced: () => void;
}

const inputCls = (invalid: boolean) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-sm text-charcoal placeholder:text-charcoal/35 focus:outline-none focus:ring-1 ${
    invalid ? 'border-red-400 focus:border-red-500 focus:ring-red-400' : 'border-gold/40 focus:border-gold focus:ring-gold'
  }`;

/** Defined at module level so typing never remounts the input (which would steal focus). */
function TextField({
  id, label, value, onChange, error, optional, className = '', ...rest
}: {
  id: keyof CheckoutDetails;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  optional?: boolean;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange'>) {
  return (
    <label htmlFor={`co-${id}`} className={`block ${className}`}>
      <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-charcoal/70">
        {label}
        {optional && <span className="ml-1 normal-case tracking-normal text-charcoal/40">(optional)</span>}
      </span>
      <input
        id={`co-${id}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? `co-${id}-err` : undefined}
        className={inputCls(!!error)}
        {...rest}
      />
      {error && <span id={`co-${id}-err`} role="alert" className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  );
}

/** State picker for Indian addresses (so shipping can be worked out reliably). */
function StateSelect({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <label htmlFor="co-state" className="block">
      <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-charcoal/70">State</span>
      <span className="relative block">
        <select
          id="co-state"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="address-level1"
          aria-invalid={!!error}
          aria-describedby={error ? 'co-state-err' : undefined}
          className={`${inputCls(!!error)} appearance-none pr-10 cursor-pointer`}
        >
          <option value="">Choose a state</option>
          {INDIAN_STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/50" />
      </span>
      {error && <span id="co-state-err" role="alert" className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  );
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ cart, extras, onEditBag, onContinueShopping, onHome, onPlaced }) => {
  const [d, setD] = useState<CheckoutDetails>(EMPTY_DETAILS);
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [placed, setPlaced] = useState<{ ref: string; url: string; total: number; payment: PaymentMode } | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  const set = (k: keyof CheckoutDetails) => (v: string) => {
    setD((cur) => ({ ...cur, [k]: v }));
    if (errors[k]) setErrors((cur) => ({ ...cur, [k]: undefined }));
  };

  const placeOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateCheckout(d);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      document.getElementById(first === 'payment' ? 'co-payment' : `co-${first}`)?.focus();
      return;
    }
    const ref = makeOrderRef();
    const siteUrl = window.location.origin + window.location.pathname;
    const url = orderWhatsAppUrl(buildOrderMessage(ref, cart, extras, d, siteUrl));
    // Must run inside the click so browsers do not block the new tab.
    window.open(url, '_blank', 'noopener,noreferrer');
    // Save the order at the same moment (the bag is emptied below, so pass copies).
    const orderCart = cart;
    const orderExtras = extras;
    const orderDetails = d;
    setSaveState('saving');
    void recordOrder(ref, orderCart, orderExtras, orderDetails).then((res) => setSaveState(res.ok ? 'saved' : 'failed'));
    setPlaced({ ref, url, total: extras.total + (shippingFor(extras.total, d.state) ?? 0), payment: d.payment as PaymentMode });
    onPlaced();
    window.scrollTo({ top: 0 });
  };

  /* ------------------------------ after placing ------------------------------ */
  if (placed) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-20 text-center animate-fade-in" data-purpose="checkout-done">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
          <CheckCircle2 className="h-8 w-8 text-gold-dark" />
        </div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-gold-dark">Order {placed.ref}</p>
        <h1 className="mt-3 font-serif text-3xl sm:text-4xl text-[#241718]">Almost done</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-charcoal/70">
          WhatsApp has opened with your order already written. <strong className="font-semibold text-charcoal">Press send</strong> to place it.
          {placed.payment === 'upi'
            ? ` We will reply with our UPI details for ${formatINR(placed.total)}.`
            : ` You will pay ${formatINR(placed.total)} in cash when it is delivered.`}
        </p>
        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <a
            href={placed.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-burgundy px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#FAF6F0] hover:bg-[#581720]"
          >
            <MessageCircle className="h-4 w-4 text-gold-light" /> Open WhatsApp again
          </a>
          <button
            type="button"
            onClick={onContinueShopping}
            className="cursor-pointer rounded-full border border-gold/40 bg-white px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-charcoal hover:border-gold"
          >
            Continue shopping
          </button>
        </div>
        <p className="mt-6 text-xs text-charcoal/50">WhatsApp did not open? Use the button above, or keep this order number: {placed.ref}.</p>
        {saveState === 'failed' && (
          <p role="status" className="mt-2 text-xs text-charcoal/50">
            We could not save a copy of this order on our side. Please make sure you send the WhatsApp message so we receive it.
          </p>
        )}
      </section>
    );
  }

  /* ------------------------------ empty bag ------------------------------ */
  if (cart.length === 0) {
    return (
      <section className="max-w-xl mx-auto px-6 py-20 text-center animate-fade-in">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-gold/30 bg-gold/10">
          <ShoppingBag className="h-7 w-7 text-gold-dark" />
        </div>
        <h1 className="font-serif text-3xl text-charcoal">Your bag is empty</h1>
        <p className="mt-2 text-sm text-charcoal/60">Add a saree or blouse to your bag, then come back to check out.</p>
        <button
          type="button"
          onClick={onContinueShopping}
          className="mt-6 cursor-pointer rounded-full border border-gold/50 bg-burgundy px-7 py-3 text-xs uppercase tracking-[0.2em] text-[#FAF6F0] hover:bg-[#581720]"
        >
          Shop sarees
        </button>
      </section>
    );
  }

  /* ------------------------------ form ------------------------------ */
  const itemCount = cart.reduce((s, i) => s + i.quantity, 0);
  const shipping = shippingFor(extras.total, d.state);
  const toFree = FREE_SHIPPING_MIN - extras.total;
  const paymentOptions: Array<{ id: PaymentMode; title: string; body: string; Icon: React.ElementType }> = [
    { id: 'upi', title: 'UPI', body: 'Pay with any UPI app. We share our UPI details on WhatsApp after you send the order.', Icon: Smartphone },
    { id: 'cod', title: 'Cash on Delivery', body: 'Pay in cash when your order arrives.', Icon: Banknote },
  ];

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-12 py-8 lg:py-12 animate-fade-in" data-purpose="checkout">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-charcoal/60">
        <button onClick={onHome} className="cursor-pointer hover:text-burgundy">Home</button>
        <ChevronRight className="h-3 w-3 opacity-40" />
        <button onClick={onEditBag} className="cursor-pointer hover:text-burgundy">Bag</button>
        <ChevronRight className="h-3 w-3 opacity-40" />
        <span className="font-medium text-burgundy">Checkout</span>
      </nav>

      <h1 className="mb-8 font-serif text-4xl sm:text-5xl text-[#241718]">Checkout</h1>

      <form onSubmit={placeOrder} noValidate className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
        <div className="space-y-8">
          {/* Contact */}
          <fieldset className="rounded-2xl border border-gold/30 bg-white/70 p-5 sm:p-6">
            <legend className="px-1 font-serif text-2xl text-[#241718]">Contact</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <TextField id="name" label="Full name" value={d.name} onChange={set('name')} error={errors.name} autoComplete="name" maxLength={80} className="sm:col-span-2" />
              <TextField id="phone" label="Phone / WhatsApp" value={d.phone} onChange={set('phone')} error={errors.phone} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="98765 43210" />
              <TextField id="email" label="Email" optional value={d.email} onChange={set('email')} error={errors.email} type="email" autoComplete="email" maxLength={120} />
            </div>
          </fieldset>

          {/* Address */}
          <fieldset className="rounded-2xl border border-gold/30 bg-white/70 p-5 sm:p-6">
            <legend className="px-1 font-serif text-2xl text-[#241718]">Delivery address</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <TextField id="address1" label="House / flat, building, street" value={d.address1} onChange={set('address1')} error={errors.address1} autoComplete="address-line1" maxLength={160} className="sm:col-span-2" />
              <TextField id="address2" label="Area / locality" optional value={d.address2} onChange={set('address2')} autoComplete="address-line2" maxLength={160} className="sm:col-span-2" />
              <TextField id="landmark" label="Landmark" optional value={d.landmark} onChange={set('landmark')} maxLength={120} className="sm:col-span-2" />
              <TextField id="city" label="City" value={d.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" maxLength={80} />
              {/^\s*(india|bharat|in)\s*$/i.test(d.country) ? (
                <StateSelect value={d.state} onChange={set('state')} error={errors.state} />
              ) : (
                <TextField id="state" label="State / region" value={d.state} onChange={set('state')} error={errors.state} autoComplete="address-level1" maxLength={80} />
              )}
              <TextField id="pincode" label="PIN code" value={d.pincode} onChange={set('pincode')} error={errors.pincode} inputMode="numeric" autoComplete="postal-code" maxLength={12} />
              <TextField id="country" label="Country" value={d.country} onChange={set('country')} error={errors.country} autoComplete="country-name" maxLength={60} />
            </div>
          </fieldset>

          {/* Payment */}
          <fieldset className="rounded-2xl border border-gold/30 bg-white/70 p-5 sm:p-6" aria-describedby={errors.payment ? 'co-payment-err' : undefined}>
            <legend className="px-1 font-serif text-2xl text-[#241718]">Payment method</legend>
            <div id="co-payment" tabIndex={-1} className="mt-2 grid gap-3 sm:grid-cols-2 outline-none">
              {paymentOptions.map(({ id, title, body, Icon }) => {
                const on = d.payment === id;
                return (
                  <label
                    key={id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${
                      on ? 'border-burgundy bg-burgundy/[0.04] shadow-xs' : 'border-gold/30 bg-white hover:border-gold'
                    }`}
                  >
                    <input type="radio" name="payment" value={id} checked={on} onChange={() => set('payment')(id)} className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-burgundy" />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-semibold text-charcoal">
                        <Icon className="h-4 w-4 text-gold-dark" /> {title}
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-charcoal/60">{body}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.payment && <p id="co-payment-err" role="alert" className="mt-2 text-xs text-red-700">{errors.payment}</p>}
          </fieldset>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-36 lg:self-start">
          <div className="rounded-2xl border border-gold/40 bg-white p-5 sm:p-6 shadow-[0_10px_30px_-18px_rgba(67,23,29,0.35)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-2xl text-[#241718]">Your order</h2>
              <button type="button" onClick={onEditBag} className="cursor-pointer text-xs uppercase tracking-wider text-burgundy underline underline-offset-2">
                Edit bag
              </button>
            </div>

            <ul className="max-h-[38vh] space-y-3 overflow-y-auto pr-1">
              {cart.map((item) => {
                const i = item.product.shades.indexOf(item.selectedShade);
                const colour = item.selectedShade ? item.product.shadeLabels[i] : '';
                return (
                  <li key={`${item.product.id}-${item.selectedShade}`} className="flex gap-3">
                    <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-gold/20 bg-[#ECE4D8]">
                      {item.product.imageThumb ? (
                        <img src={item.product.imageThumb} alt="" className="h-full w-full object-cover object-top" />
                      ) : (
                        <Sparkles className="m-auto mt-7 h-4 w-4 text-gold" aria-hidden />
                      )}
                      <span className="absolute right-1 top-1 rounded-full bg-burgundy px-1.5 text-[10px] text-white">{item.quantity}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-serif text-base capitalize leading-snug text-charcoal">{item.product.name}</p>
                      {colour && <p className="mt-0.5 text-[11px] text-charcoal/55">Colour: {colour}</p>}
                    </div>
                    <p className="shrink-0 font-serif text-sm tabular-nums text-charcoal">{formatINR(item.product.price * item.quantity)}</p>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-5 space-y-1.5 border-t border-gold/25 pt-4 text-sm text-charcoal/70">
              <div className="flex justify-between"><dt>Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})</dt><dd className="tabular-nums">{formatINR(extras.subtotal)}</dd></div>
              {extras.fallPico && <div className="flex justify-between"><dt>Fall &amp; pico</dt><dd className="text-gold-dark">Free</dd></div>}
              {extras.underskirt && <div className="flex justify-between"><dt>Matching underskirt</dt><dd className="tabular-nums">{formatINR(650)}</dd></div>}
              {extras.giftBox && <div className="flex justify-between"><dt>Gift box &amp; pouch</dt><dd className="tabular-nums">{formatINR(250)}</dd></div>}
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd className={shipping === 0 ? 'text-gold-dark' : 'tabular-nums'}>{shipping === null ? 'Choose your state' : shipping === 0 ? 'Free' : formatINR(shipping)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-gold/25 pt-3 font-serif text-lg text-charcoal">
                <dt>Total</dt>
                <dd className="font-semibold tabular-nums text-burgundy">{formatINR(extras.total + (shipping ?? 0))}</dd>
              </div>
            </dl>

            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-charcoal/55">
              <Truck className="mt-0.5 h-3 w-3 shrink-0" />
              {toFree > 0 ? `Add ${formatINR(toFree)} more for free shipping. ` : ''}{SHIPPING_SUMMARY}
            </p>

            <button
              type="submit"
              className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-gold/50 bg-burgundy py-4 text-xs font-medium uppercase tracking-[0.22em] text-[#FAF6F0] shadow-[0_4px_20px_rgba(197,155,75,0.3)] transition-colors hover:bg-[#581720]"
            >
              <MessageCircle className="h-4 w-4 text-gold-light" /> Place order on WhatsApp
            </button>
            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-charcoal/55">
              <Lock className="mt-0.5 h-3 w-3 shrink-0" />
              Your order opens in WhatsApp with all the details filled in. Press send there to confirm it.
            </p>
            <a href="#returns" className="mt-2 block text-[11px] text-burgundy underline underline-offset-2">Returns &amp; exchange policy</a>
            <button type="button" onClick={onContinueShopping} className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-xs text-charcoal/60 hover:text-burgundy">
              <ArrowLeft className="h-3.5 w-3.5" /> Continue shopping
            </button>
          </div>
        </aside>
      </form>
    </section>
  );
};
