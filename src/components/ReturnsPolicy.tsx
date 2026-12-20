import React from 'react';
import { ChevronRight, MessageCircle } from 'lucide-react';
import { ORDER_WHATSAPP, SHIPPING_SUMMARY } from '../lib/checkout';
import { REGISTERED_ADDRESS, SELLER_NAME } from '../lib/company';

/** Standard returns, exchange and shipping policy. Review the wording before relying on it. */
export const ReturnsPolicy: React.FC<{ onHome: () => void }> = ({ onHome }) => {
  const wa = `https://wa.me/${ORDER_WHATSAPP}?text=${encodeURIComponent('Hello EKAM, I would like to request a return / exchange. My order number is: ')}`;
  const sections: Array<{ title: string; body: React.ReactNode }> = [
    {
      title: 'Return and exchange window',
      body: <p>You can request a return or exchange within <strong>7 days of delivery</strong>.</p>,
    },
    {
      title: 'What can be returned or exchanged',
      body: (
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The product is unused, unwashed and unaltered.</li>
          <li>All original tags, labels and packaging are intact.</li>
          <li>The product has not been stitched, cut or customised.</li>
        </ul>
      ),
    },
    {
      title: 'What cannot be returned',
      body: (
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Sarees on which fall and pico, or any other stitching, has been done at your request.</li>
          <li>Ready-made or custom-stitched blouses, unless they arrive damaged or wrong.</li>
          <li>Underskirts and petticoats, for hygiene reasons.</li>
          <li>Gift boxes and other add-on services.</li>
          <li>Products bought on sale or clearance, unless they arrive damaged or wrong.</li>
        </ul>
      ),
    },
    {
      title: 'Damaged, defective or wrong product',
      body: (
        <>
          <p>
            Tell us within <strong>48 hours of delivery</strong>, with photos and an unboxing video. We will replace the product, or refund it if a
            replacement is not available, at no cost to you.
          </p>
          <p className="mt-2 text-charcoal/60">
            Handloom and hand-printed textiles have small irregularities in weave, print and colour. These are part of the craft and are not
            treated as defects. Colours may also look slightly different on different screens.
          </p>
        </>
      ),
    },
    {
      title: 'Exchanges',
      body: (
        <p>
          You can exchange a product for another product of the same or higher value, subject to availability. If the new product costs more, you
          pay the difference. Each order can be exchanged once.
        </p>
      ),
    },
    {
      title: 'Refunds',
      body: (
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Refunds are processed within 5 to 7 working days after the returned product reaches us and passes a quality check.</li>
          <li>UPI payments are refunded to the same UPI account. Cash on Delivery orders are refunded by UPI or bank transfer to details you share with us.</li>
          <li>Shipping charges are not refunded, except when the product was damaged, defective or wrong.</li>
        </ul>
      ),
    },
    {
      title: 'Return shipping',
      body: (
        <p>
          For damaged, defective or wrong products we arrange and pay for the return. For other returns and exchanges the return shipping is paid by
          you; we will share the address and the best way to send it.
        </p>
      ),
    },
    {
      title: 'Shipping charges',
      body: <p>{SHIPPING_SUMMARY}</p>,
    },
    {
      title: 'How to request a return or exchange',
      body: (
        <>
          <p>
            Message us on WhatsApp at <strong>+91 81145 08593</strong> with your order number (for example EK-261220-K7Q2MX), the product, the
            reason, and photos.
          </p>
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-gold/50 bg-burgundy px-6 py-3 text-[11px] font-medium uppercase tracking-[0.2em] text-[#FAF6F0] hover:bg-[#581720]"
          >
            <MessageCircle className="h-4 w-4 text-gold-light" /> Request on WhatsApp
          </a>
        </>
      ),
    },
  ];

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-8 lg:py-14 animate-fade-in" data-purpose="returns-policy">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-charcoal/60">
        <button onClick={onHome} className="cursor-pointer hover:text-burgundy">Home</button>
        <ChevronRight className="h-3 w-3 opacity-40" />
        <span className="font-medium text-burgundy">Returns &amp; Exchange</span>
      </nav>
      <h1 className="font-serif text-4xl sm:text-5xl text-[#241718]">Returns &amp; Exchange Policy</h1>
      <p className="mt-3 text-sm text-charcoal/60">Applies to all orders placed on this website.</p>

      <div className="mt-8 divide-y divide-gold/20 rounded-2xl border border-gold/30 bg-white/70">
        {sections.map((s) => (
          <div key={s.title} className="p-5 sm:p-6">
            <h2 className="mb-2 font-serif text-xl text-[#241718]">{s.title}</h2>
            <div className="text-sm leading-relaxed text-charcoal/75">{s.body}</div>
          </div>
        ))}
      </div>

      <p className="mt-6 text-xs leading-relaxed text-charcoal/50">
        {SELLER_NAME}, {REGISTERED_ADDRESS}
      </p>
    </section>
  );
};
