export type ProductCategory = 'sarees' | 'blouses';
export type StockStatus = 'in_stock' | 'out_of_stock';

export interface ProductImage {
  id: string;
  url: string;
  thumbUrl?: string;
  storagePath?: string;
  thumbPath?: string;
  width?: number;
  height?: number;
  displayOrder: number;
}

export interface Product {
  id: string;
  name: string;
  tag: string;
  /** Presentational classes for the tag badge (derived, not stored). */
  tagClass: string;
  price: number;
  /** Derived from price. */
  priceFormatted: string;
  weaveType?: string;
  fabric: string;
  category: ProductCategory;
  subCategory?: string;
  /** Primary image URL ('' when the product has no image). */
  image: string;
  /** Smaller rendition for grids/thumbnails (falls back to image). */
  imageThumb: string;
  imageRecord?: ProductImage;
  /** All images, in display order. images[0] is the primary image. */
  images: ProductImage[];
  /** Slugs of the Craft / Mood / Season / Occasion collections this product is in (see lib/collections). */
  collections: string[];
  /** True while the product is hidden from the store. Undefined if the database predates drafts. */
  isDraft?: boolean;
  alt: string;
  shades: string[];
  shadeLabels: string[];
  description: string;
  isBestseller: boolean;
  isNewArrival: boolean;
  inStock: boolean;
  availabilityNote: string;
  createdAt?: string;
  /** Raw timestamp string from the database; used for optimistic concurrency. */
  updatedAt?: string;
  deletedAt?: string | null;
}

export type ReviewStatus = 'pending' | 'approved' | 'hidden';
export type ReviewCategory = 'bridal' | 'connoisseur' | 'international';

export interface CustomerReview {
  id: string;
  name: string;
  location: string;
  productId?: string | null;
  product: string;
  /** Human-readable date derived from createdAt. */
  date: string;
  createdAt?: string;
  updatedAt?: string;
  rating: number;
  badge: string;
  category: ReviewCategory;
  quote: string;
  avatarInitials: string;
  status: ReviewStatus;
  curatorReply?: string;
}

export type AdminRole = 'owner' | 'editor';

export interface AdminUser {
  userId: string;
  email: string;
  displayName: string | null;
  role: AdminRole;
  isActive: boolean;
  createdAt?: string;
  lastSignInAt?: string | null;
}

export interface AuditEntry {
  id: number;
  occurredAt: string;
  actorId: string | null;
  actorEmail: string | null;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  entity: string;
  entityId: string | null;
  changes: Record<string, unknown> | null;
}

export interface DashboardStats {
  products_active: number;
  products_in_stock: number;
  products_out_of_stock: number;
  products_archived: number;
  products_without_image: number;
  products_bestseller: number;
  products_new_arrival: number;
  products_added_30d: number;
  reviews_pending: number;
  reviews_approved: number;
  reviews_hidden: number;
  reviews_received_30d: number;
  reviews_avg_rating: number | null;
  admins_active: number;
  admins_inactive: number;
  /** Present once supabase/migrations/20261118000500_checkout_orders.sql has run. Cancelled orders are excluded. */
  orders_total?: number;
  orders_30d?: number;
  orders_cancelled?: number;
  revenue_total?: number;
  revenue_30d?: number;
}

export interface CartItem {
  product: Product;
  selectedShade: string;
  quantity: number;
}

export type Page =
  | 'home'
  | 'new-arrivals'
  | 'sarees'
  | 'blouses'
  | 'bestsellers'
  | 'collections'
  | 'collection'
  | 'ekaah'
  | 'checkout'
  | 'returns'
  | 'product'
  | 'admin';

/** Uniform result shape for every service call. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };
