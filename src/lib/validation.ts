import type { ProductCategory, ReviewCategory, ReviewStatus } from '../types';

/**
 * Client-side validation. The database enforces the same limits with CHECK
 * constraints and RLS; these checks exist to give users clear, early feedback.
 */

export type FieldErrors = Record<string, string>;

export const LIMITS = {
  productName: 200,
  productDescription: 5000,
  shortText: 120,
  availabilityNote: 200,
  maxPrice: 10_000_000,
  maxShades: 12,
  reviewerName: 80,
  reviewLocation: 80,
  reviewQuoteMin: 10,
  reviewQuoteMax: 2000,
  reply: 2000,
  imageInputBytes: 15 * 1024 * 1024,
} as const;

export const PRODUCT_CATEGORIES: ProductCategory[] = ['sarees', 'blouses'];
export const REVIEW_CATEGORIES: ReviewCategory[] = ['bridal', 'connoisseur', 'international'];
export const REVIEW_STATUSES: ReviewStatus[] = ['pending', 'approved', 'hidden'];
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp)$/i;
const HEX = /^#[0-9a-f]{6}$/i;

export interface ProductInput {
  name: string;
  price: number;
  category: ProductCategory;
  subCategory?: string;
  fabric: string;
  description: string;
  tag?: string;
  availabilityNote?: string;
  shades: string[];
  shadeLabels: string[];
}

/** draft: true relaxes the rules so a half-filled draft can be saved. */
export function validateProduct(p: ProductInput, opts: { draft?: boolean } = {}): FieldErrors {
  const e: FieldErrors = {};
  const name = (p.name || '').trim();
  if (!name) e.name = 'Name is required.';
  else if (name.length > LIMITS.productName) e.name = `Name must be at most ${LIMITS.productName} characters.`;

  if (!Number.isFinite(p.price) || p.price < 0) e.price = 'Enter a valid price (0 or more).';
  else if (p.price > LIMITS.maxPrice) e.price = 'Price is unrealistically high.';

  if (!PRODUCT_CATEGORIES.includes(p.category)) e.category = 'Choose a category.';
  if ((p.subCategory || '').length > 80) e.subCategory = 'Sub-category is too long.';
  if ((p.fabric || '').length > LIMITS.shortText) e.fabric = 'Fabric is too long.';
  if ((p.tag || '').length > 40) e.tag = 'Tag is too long.';
  if ((p.availabilityNote || '').length > LIMITS.availabilityNote) e.availabilityNote = 'Note is too long.';

  const desc = (p.description || '').trim();
  if (!desc) {
    if (!opts.draft) e.description = 'Description is required.';
  } else if (desc.length > LIMITS.productDescription) e.description = 'Description is too long.';

  if (p.shades.length !== p.shadeLabels.length) e.shades = 'Each colour needs a label.';
  else if (p.shades.length > LIMITS.maxShades) e.shades = `At most ${LIMITS.maxShades} colours.`;
  else if (p.shades.some((s) => !HEX.test(s))) e.shades = 'Colours must be hex values like #7D2228.';
  else if (p.shadeLabels.some((l) => !l.trim() || l.length > 40)) e.shades = 'Colour labels must be 1–40 characters.';
  else if (new Set(p.shades.map((s) => s.toLowerCase())).size !== p.shades.length) e.shades = 'Colours must be unique.';
  return e;
}

export interface ReviewInput {
  name: string;
  location: string;
  quote: string;
  rating: number;
  category: ReviewCategory;
  curatorReply?: string;
}

export function validateReview(r: ReviewInput): FieldErrors {
  const e: FieldErrors = {};
  const name = (r.name || '').trim();
  if (!name) e.name = 'Name is required.';
  else if (name.length > LIMITS.reviewerName) e.name = 'Name is too long.';
  if ((r.location || '').trim().length > LIMITS.reviewLocation) e.location = 'Location is too long.';
  const q = (r.quote || '').trim();
  if (q.length < LIMITS.reviewQuoteMin) e.quote = `Please write at least ${LIMITS.reviewQuoteMin} characters.`;
  else if (q.length > LIMITS.reviewQuoteMax) e.quote = `Review must be at most ${LIMITS.reviewQuoteMax} characters.`;
  if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) e.rating = 'Rating must be 1–5.';
  if (!REVIEW_CATEGORIES.includes(r.category)) e.category = 'Choose a category.';
  if ((r.curatorReply || '').length > LIMITS.reply) e.curatorReply = 'Reply is too long.';
  return e;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number]) || !ALLOWED_IMAGE_EXT.test(file.name)) {
    return 'Only JPG, PNG or WEBP images are allowed.';
  }
  if (file.size > LIMITS.imageInputBytes) return 'Image is larger than 15 MB.';
  if (file.size === 0) return 'The file is empty.';
  return null;
}

/**
 * Makes free text safe to embed in a PostgREST `or=(...)` / `ilike` filter.
 * Removes characters that have meaning in the filter grammar or in LIKE.
 */
export function sanitizeSearch(input: string): string {
  return input.replace(/[,()*%\\:"'.]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

export const hasErrors = (e: FieldErrors) => Object.keys(e).length > 0;
