import type { CartItem } from '../types';
import { formatINR } from './format';

/** Orders are sent to this WhatsApp number (country code first, digits only). */
export const ORDER_WHATSAPP = '918114508593';

/* ------------------------------------------------------------------ */
/* Shipping (keep in step with public.place_order in the database)     */
/* ------------------------------------------------------------------ */

/** Bag value (items + services) from which shipping is free. */
export const FREE_SHIPPING_MIN = 1999;
export const SHIPPING_BIHAR_JHARKHAND = 99;
export const SHIPPING_STANDARD = 149;

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
] as const;

/**
 * Shipping for a bag. Returns null when it depends on a state that has not been entered yet.
 * Free at or above FREE_SHIPPING_MIN; otherwise ₹99 to Bihar / Jharkhand and ₹149 everywhere else.
 */
export function shippingFor(bagValue: number, state: string): number | null {
  if (bagValue >= FREE_SHIPPING_MIN) return 0;
  if (!state.trim()) return null;
  return /^\s*(bihar|jharkhand)\s*$/i.test(state) ? SHIPPING_BIHAR_JHARKHAND : SHIPPING_STANDARD;
}

export const SHIPPING_SUMMARY = `Free shipping on orders of ₹1,999 and above. Below that, ₹${SHIPPING_BIHAR_JHARKHAND} to Bihar and Jharkhand and ₹${SHIPPING_STANDARD} to other states and metros.`;

export type PaymentMode = 'upi' | 'cod';

export const PAYMENT_LABEL: Record<PaymentMode, string> = {
  upi: 'UPI',
  cod: 'Cash on Delivery',
};

export interface CheckoutDetails {
  name: string;
  phone: string;
  email: string;
  address1: string;
  address2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  payment: PaymentMode | '';
}

export const EMPTY_DETAILS: CheckoutDetails = {
  name: '',
  phone: '',
  email: '',
  address1: '',
  address2: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
  country: 'India',
  payment: '',
};

export interface BagExtras {
  fallPico: boolean;
  underskirt: boolean;
  giftBox: boolean;
  giftNote: string;
  subtotal: number;
  addOns: number;
  total: number;
}

export type CheckoutErrors = Partial<Record<keyof CheckoutDetails, string>>;

const isIndia = (country: string) => /^\s*(india|bharat|in)\s*$/i.test(country);
const digits = (s: string) => s.replace(/\D/g, '');

export function validateCheckout(d: CheckoutDetails): CheckoutErrors {
  const e: CheckoutErrors = {};
  const india = isIndia(d.country);

  if (!d.name.trim()) e.name = 'Please enter your full name.';
  else if (d.name.trim().length > 80) e.name = 'Name is too long.';

  const phone = digits(d.phone);
  if (india) {
    // Accept 98765 43210, +91 98765 43210, 098765 43210.
    const local = phone.replace(/^(91|0)(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(local)) e.phone = 'Enter a valid 10-digit mobile number.';
  } else if (phone.length < 7 || phone.length > 15) e.phone = 'Enter a valid phone number with country code.';

  if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = 'Enter a valid email address, or leave it empty.';

  if (!d.address1.trim()) e.address1 = 'Please enter your house / flat and street.';
  if (!d.city.trim()) e.city = 'Please enter your city.';
  if (!d.state.trim()) e.state = india ? 'Please choose your state.' : 'Please enter your state or region.';
  if (india) {
    if (!/^[1-9]\d{5}$/.test(digits(d.pincode))) e.pincode = 'Enter a valid 6-digit PIN code.';
  } else if (!d.pincode.trim()) e.pincode = 'Please enter your postal code.';
  if (!d.country.trim()) e.country = 'Please enter your country.';

  if (!d.payment) e.payment = 'Choose a payment method.';
  return e;
}

/** Short reference the store and customer can both quote, e.g. EK-261219-K7Q2MX. Also saved with the order. */
export function makeOrderRef(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${String(date.getFullYear()).slice(2)}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  // No 0/O/1/I so it is easy to read out over the phone.
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const rand = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `EK-${stamp}-${rand}`;
}

function colourOf(item: CartItem): string {
  if (!item.selectedShade) return '';
  const i = item.product.shades.indexOf(item.selectedShade);
  return item.product.shadeLabels[i] || '';
}

/** The order as a WhatsApp message (WhatsApp shows *text* in bold). */
export function buildOrderMessage(ref: string, cart: CartItem[], extras: BagExtras, d: CheckoutDetails, siteUrl: string): string {
  const lines: string[] = [];
  lines.push('*New order - House of Ekam*');
  lines.push(`Order ref: ${ref}`);
  lines.push('');
  lines.push('*Items*');
  cart.forEach((item, idx) => {
    const colour = colourOf(item);
    lines.push(
      `${idx + 1}. ${item.product.name}${colour ? ` (Colour: ${colour})` : ''} x ${item.quantity} = ${formatINR(item.product.price * item.quantity)}`,
    );
    lines.push(`   ${siteUrl}#product/${encodeURIComponent(item.product.id)}`);
  });
  lines.push('');
  if (extras.fallPico) lines.push('Fall & pico: Free');
  if (extras.underskirt) lines.push(`Matching underskirt: ${formatINR(650)}`);
  if (extras.giftBox) lines.push(`Gift box & muslin pouch: ${formatINR(250)}`);
  if (extras.giftBox && extras.giftNote.trim()) lines.push(`Gift note: "${extras.giftNote.trim()}"`);
  const shipping = shippingFor(extras.total, d.state) ?? SHIPPING_STANDARD;
  lines.push(`Subtotal: ${formatINR(extras.subtotal)}`);
  if (extras.addOns > 0) lines.push(`Services: ${formatINR(extras.addOns)}`);
  lines.push(`Shipping: ${shipping === 0 ? 'Free' : formatINR(shipping)}`);
  lines.push(`*Total: ${formatINR(extras.total + shipping)}*`);
  lines.push('');
  lines.push(`*Payment:* ${d.payment ? PAYMENT_LABEL[d.payment] : '-'}`);
  lines.push('');
  lines.push('*Customer*');
  lines.push(d.name.trim());
  lines.push(`Phone: ${d.phone.trim()}`);
  if (d.email.trim()) lines.push(`Email: ${d.email.trim()}`);
  lines.push('');
  lines.push('*Delivery address*');
  lines.push(d.address1.trim());
  if (d.address2.trim()) lines.push(d.address2.trim());
  if (d.landmark.trim()) lines.push(`Landmark: ${d.landmark.trim()}`);
  lines.push(`${d.city.trim()}, ${d.state.trim()} ${d.pincode.trim()}`);
  lines.push(d.country.trim());
  return lines.join('\n');
}

export function orderWhatsAppUrl(message: string): string {
  return `https://wa.me/${ORDER_WHATSAPP}?text=${encodeURIComponent(message)}`;
}
