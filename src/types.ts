export interface Product {
  id: string;
  name: string;
  tag: string;
  tagClass: string;
  price: number;
  priceFormatted: string;
  daysOnLoom: number;
  weaveType: string;
  fabric: string;
  category: 'sarees' | 'blouses' | 'new-arrivals' | 'bestsellers';
  subCategory?: 'ready-made' | 'unstitched';
  occasion: string;
  technique: string;
  image: string;
  alt: string;
  shades: string[];
  shadeLabels: string[];
  description: string;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  inStock?: boolean; // true = Available, false = Out of stock
  stockCount?: number;
  availabilityNote?: string; // e.g. "Will be available: 15 March 2026"
}

export interface CustomerReview {
  id: string;
  name: string;
  location: string;
  product: string;
  date: string;
  rating: number;
  badge: string;
  category: 'bridal' | 'connoisseur' | 'international';
  quote: string;
  avatarInitials: string;
  status?: 'approved' | 'pending' | 'hidden';
  curatorReply?: string;
}

export interface AdminUser {
  email: string;
  name: string;
  role: string;
  lastLogin?: string;
}

export interface CartItem {
  product: Product;
  selectedShade: string;
  quantity: number;
}

export type Page = 'home' | 'new-arrivals' | 'sarees' | 'blouses' | 'admin';
