import { Product, CustomerReview } from '../types';

/**
 * Real Data Architecture:
 * Demo products have been completely removed.
 * Products are strictly fetched live from Supabase or created via the Curator Atelier.
 */
export const INITIAL_PRODUCTS: Product[] = [];

export const INITIAL_REVIEWS: CustomerReview[] = [];

/**
 * Verified Saree sub-categories from catalogue
 */
export const SAREE_SUBCATEGORIES = [
  'Ajrakh & Block print',
  'Banaras',
  'Chanderi Rs 2500',
  'Chiffon',
  'Chikankari Lucknowi work',
  'Cotton',
  'EKAAH-Uniquely You',
  'Gerorgette',
  'In Trend',
  'Mukaish work',
  'Tissue in trend',
  'Tussar',
] as const;
