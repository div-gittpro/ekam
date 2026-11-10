import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Product, CustomerReview } from '../types';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

// Default fallback configuration from environment if provided
const ENV_URL = import.meta.env.VITE_SUPABASE_URL || '';
const ENV_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const getStoredSupabaseConfig = (): SupabaseConfig => {
  try {
    const saved = localStorage.getItem('ekam_supabase_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.url && parsed.anonKey) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Error reading saved Supabase config:', e);
  }

  return {
    url: ENV_URL,
    anonKey: ENV_KEY,
  };
};

export const saveStoredSupabaseConfig = (config: SupabaseConfig): void => {
  try {
    localStorage.setItem('ekam_supabase_config', JSON.stringify(config));
    // Reset client singleton so next call uses updated credentials
    activeClient = null;
  } catch (e) {
    console.error('Error saving Supabase config:', e);
  }
};

export const isConfigValid = (config?: SupabaseConfig | null): boolean => {
  if (!config) return false;
  const url = (config.url || '').trim();
  const key = (config.anonKey || '').trim();
  if (!url || !key) return false;
  if (url.includes('your-project.supabase.co') || key.includes('your-anon-key')) return false;
  if (!url.startsWith('https://') && !url.startsWith('http://')) return false;
  return true;
};

let activeClient: SupabaseClient | null = null;

export const getSupabaseClient = (): SupabaseClient | null => {
  if (activeClient) return activeClient;

  const config = getStoredSupabaseConfig();
  if (!isConfigValid(config)) {
    return null;
  }

  try {
    activeClient = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    return activeClient;
  } catch (error) {
    console.error('Failed to initialize Supabase client:', error);
    return null;
  }
};

// SQL Schema for user convenience to run in Supabase SQL editor
export const SUPABASE_SQL_SCHEMA = `-- HOUSE OF EKAM DATABASE SCHEMA
-- Run this in your Supabase SQL Editor (SQL Query tab)

-- 1. Create Products Table
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tag TEXT,
  tag_class TEXT,
  price NUMERIC NOT NULL,
  price_formatted TEXT,
  days_on_loom INTEGER DEFAULT 0,
  weave_type TEXT,
  fabric TEXT,
  category TEXT NOT NULL DEFAULT 'sarees',
  sub_category TEXT,
  occasion TEXT,
  technique TEXT,
  image TEXT,
  alt TEXT,
  shades JSONB DEFAULT '[]'::jsonb,
  shade_labels JSONB DEFAULT '[]'::jsonb,
  description TEXT,
  is_bestseller BOOLEAN DEFAULT false,
  is_new_arrival BOOLEAN DEFAULT false,
  in_stock BOOLEAN DEFAULT true,
  stock_count INTEGER DEFAULT 1,
  availability_note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure all necessary columns exist if table was created in an earlier session
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sub_category TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_bestseller BOOLEAN DEFAULT false;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS in_stock BOOLEAN DEFAULT true;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock_count INTEGER DEFAULT 1;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS availability_note TEXT;

-- 2. Create Reviews Table
CREATE TABLE IF NOT EXISTS public.reviews (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  product TEXT,
  date TEXT,
  rating INTEGER DEFAULT 5,
  badge TEXT,
  category TEXT DEFAULT 'bridal',
  quote TEXT NOT NULL,
  avatar_initials TEXT,
  status TEXT DEFAULT 'approved',
  curator_reply TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Enable Row Level Security (RLS) & Allow Public Read/Write
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read on products" ON public.products;
DROP POLICY IF EXISTS "Allow public write on products" ON public.products;
DROP POLICY IF EXISTS "Allow public all on products" ON public.products;

CREATE POLICY "Allow public all on products" ON public.products 
  FOR ALL 
  TO public, anon, authenticated 
  USING (true) 
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read on reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow public write on reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow public all on reviews" ON public.reviews;

CREATE POLICY "Allow public all on reviews" ON public.reviews 
  FOR ALL 
  TO public, anon, authenticated 
  USING (true) 
  WITH CHECK (true);

GRANT ALL ON TABLE public.products TO anon, authenticated;
GRANT ALL ON TABLE public.reviews TO anon, authenticated;

-- 4. Enable Realtime Publications
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;
`;

// Transform DB row (snake_case) to Product (camelCase)
export const mapDbToProduct = (row: any): Product => ({
  id: row.id,
  name: row.name || 'Untitled Brocade',
  tag: row.tag || '',
  tagClass: row.tag_class || 'bg-burgundy text-[#FAF4ED] border-gold/40',
  price: Number(row.price) || 0,
  priceFormatted: row.price_formatted || `₹${Number(row.price || 0).toLocaleString('en-IN')}`,
  daysOnLoom: Number(row.days_on_loom) || 14,
  weaveType: row.weave_type || 'Tanchoi Satin',
  fabric: row.fabric || 'Mulberry Silk',
  category: row.category || 'sarees',
  subCategory: row.sub_category || undefined,
  occasion: row.occasion || 'Wedding & Festive',
  technique: row.technique || 'Handloom',
  image: row.image || '',
  alt: row.alt || row.name || 'EKAM Banarasi Textile',
  shades: Array.isArray(row.shades) ? row.shades : (typeof row.shades === 'string' ? JSON.parse(row.shades || '[]') : ['#822328']),
  shadeLabels: Array.isArray(row.shade_labels) ? row.shade_labels : (typeof row.shade_labels === 'string' ? JSON.parse(row.shade_labels || '[]') : ['Heritage Crimson']),
  description: row.description || '',
  isBestseller: Boolean(row.is_bestseller),
  isNewArrival: Boolean(row.is_new_arrival),
  inStock: row.in_stock !== false, // default to true
  stockCount: Number(row.stock_count ?? 1),
  availabilityNote: row.availability_note || '',
});

// Transform Product to DB row (snake_case)
export const mapProductToDb = (product: Product): any => ({
  id: product.id,
  name: product.name,
  tag: product.tag,
  tag_class: product.tagClass,
  price: product.price,
  price_formatted: product.priceFormatted || `₹${product.price.toLocaleString('en-IN')}`,
  days_on_loom: product.daysOnLoom,
  weave_type: product.weaveType,
  fabric: product.fabric,
  category: product.category,
  sub_category: product.subCategory || null,
  occasion: product.occasion,
  technique: product.technique,
  image: product.image,
  alt: product.alt,
  shades: product.shades,
  shade_labels: product.shadeLabels,
  description: product.description,
  is_bestseller: !!product.isBestseller,
  is_new_arrival: !!product.isNewArrival,
  in_stock: product.inStock !== false,
  stock_count: product.stockCount ?? 1,
  availability_note: product.availabilityNote || null,
  updated_at: new Date().toISOString(),
});

// Transform DB row to CustomerReview
export const mapDbToReview = (row: any): CustomerReview => ({
  id: row.id,
  name: row.name,
  location: row.location || 'India',
  product: row.product || 'Heirloom Brocade',
  date: row.date || 'Recently',
  rating: Number(row.rating) || 5,
  badge: row.badge || 'Verified Client',
  category: row.category || 'bridal',
  quote: row.quote,
  avatarInitials: row.avatar_initials || row.name?.slice(0, 2).toUpperCase() || 'EK',
  status: row.status || 'approved',
  curatorReply: row.curator_reply || undefined,
});

// Transform CustomerReview to DB row
export const mapReviewToDb = (rev: CustomerReview): any => ({
  id: rev.id,
  name: rev.name,
  location: rev.location,
  product: rev.product,
  date: rev.date,
  rating: rev.rating,
  badge: rev.badge,
  category: rev.category,
  quote: rev.quote,
  avatar_initials: rev.avatarInitials,
  status: rev.status || 'approved',
  curator_reply: rev.curatorReply || null,
});

// ---------------- API Operations ---------------- //

export async function testSupabaseConnection(config?: SupabaseConfig): Promise<{ success: boolean; message: string }> {
  try {
    const targetConfig = config || getStoredSupabaseConfig();
    if (!isConfigValid(targetConfig)) {
      return { 
        success: false, 
        message: 'Supabase credentials not configured. Please enter your Supabase Project URL (e.g. https://xyz.supabase.co) and public Anon Key.' 
      };
    }

    const testClient = createClient(targetConfig.url, targetConfig.anonKey);
    // Simple query to verify connection
    const { error } = await testClient.from('products').select('id').limit(1);
    
    if (error) {
      if (error.code === '42P01') {
        // Table doesn't exist yet - connection is good, but table needs creation
        return { 
          success: true, 
          message: 'Connected to Supabase! The "products" table was not found yet. Copy the SQL Schema tab and run it in your Supabase SQL editor.' 
        };
      }
      return { success: false, message: `Supabase Error: ${error.message} (${error.code || 'API error'})` };
    }

    return { success: true, message: 'Connected successfully to Supabase database!' };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Could not connect to Supabase.' };
  }
}

export async function fetchLiveProductsFromDb(): Promise<{ products: Product[] | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) {
    return { products: null, error: 'NO_CONFIG' };
  }

  try {
    const { data, error } = await client
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase fetch products error:', error);
      return { products: null, error: error.message };
    }

    if (!data || data.length === 0) {
      return { products: [], error: null };
    }

    const mapped = data.map(mapDbToProduct);
    return { products: mapped, error: null };
  } catch (err: any) {
    return { products: null, error: err.message || 'Failed to query products from Supabase' };
  }
}

export async function fetchLiveReviewsFromDb(): Promise<{ reviews: CustomerReview[] | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) {
    return { reviews: null, error: 'NO_CONFIG' };
  }

  try {
    const { data, error } = await client
      .from('reviews')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase fetch reviews error:', error);
      return { reviews: null, error: error.message };
    }

    if (!data || data.length === 0) {
      return { reviews: [], error: null };
    }

    const mapped = data.map(mapDbToReview);
    return { reviews: mapped, error: null };
  } catch (err: any) {
    return { reviews: null, error: err.message || 'Failed to query reviews from Supabase' };
  }
}

export async function upsertProductInDb(product: Product): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    const config = getStoredSupabaseConfig();
    if (!isConfigValid(config)) {
      return { 
        success: false, 
        error: 'Database not connected. Please enter your Supabase Project URL and Anon Key in Database Settings.' 
      };
    }
    return { success: false, error: 'Supabase client failed to connect.' };
  }

  try {
    const payload = mapProductToDb(product);
    const { error } = await client.from('products').upsert(payload, { onConflict: 'id' });
    if (error) {
      // If table lacks recent columns like sub_category or availability_note, fallback
      if (error.message && error.message.includes('column') && error.message.includes('does not exist')) {
        console.warn('Column mismatch detected, trying fallback payload:', error.message);
        const fallbackPayload = { ...payload };
        if (error.message.includes('sub_category')) delete fallbackPayload.sub_category;
        if (error.message.includes('is_bestseller')) delete fallbackPayload.is_bestseller;
        if (error.message.includes('availability_note')) delete fallbackPayload.availability_note;
        
        const retry = await client.from('products').upsert(fallbackPayload, { onConflict: 'id' });
        if (retry.error) {
          throw retry.error;
        }
        return { 
          success: true, 
          error: `Saved, but note: ${error.message}. Please run the updated SQL schema in your Supabase SQL editor.` 
        };
      }
      throw error;
    }
    return { success: true };
  } catch (err: any) {
    console.error('Error upserting product in Supabase:', err);
    return { success: false, error: err.message || 'Failed to sync product with Supabase' };
  }
}

export async function deleteProductFromDb(productId: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'Database not configured' };
  }

  try {
    const { error } = await client.from('products').delete().eq('id', productId);
    if (error) throw error;
    return { success: true };
  } catch (err: any) {
    console.error('Error deleting product from DB:', err);
    return { success: false, error: err.message };
  }
}

export async function upsertReviewInDb(review: CustomerReview): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'Database not configured' };
  }

  try {
    const payload = mapReviewToDb(review);
    const { error } = await client.from('reviews').upsert(payload, { onConflict: 'id' });
    if (error) throw error;
    return { success: true };
  } catch (err: any) {
    console.error('Error upserting review:', err);
    return { success: false, error: err.message };
  }
}

export async function deleteReviewFromDb(reviewId: string): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'Database not configured' };
  }

  try {
    const { error } = await client.from('reviews').delete().eq('id', reviewId);
    if (error) throw error;
    return { success: true };
  } catch (err: any) {
    console.error('Error deleting review from DB:', err);
    return { success: false, error: err.message };
  }
}

// Push all local products directly to Supabase
export async function syncLocalProductsToSupabase(products: Product[]): Promise<{ success: boolean; count: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, count: 0, error: 'Database not connected. Please configure your Supabase Project URL and Anon Key.' };
  }

  if (products.length === 0) {
    return { success: true, count: 0 };
  }

  try {
    const dbPayload = products.map(mapProductToDb);
    const { error } = await client.from('products').upsert(dbPayload, { onConflict: 'id' });
    if (error) throw error;
    return { success: true, count: products.length };
  } catch (err: any) {
    console.error('Failed to sync local products to Supabase:', err);
    return { success: false, count: 0, error: err.message || 'Failed to sync products' };
  }
}

// Batch seed initial catalog to user's Supabase database
export async function seedCatalogToSupabase(
  products: Product[],
  reviews: CustomerReview[]
): Promise<{ success: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, message: 'Please configure Supabase connection first.' };
  }

  try {
    // 1. Seed products
    const dbProducts = products.map(mapProductToDb);
    const { error: prodError } = await client.from('products').upsert(dbProducts, { onConflict: 'id' });
    if (prodError) {
      throw new Error(`Products table error: ${prodError.message}. Ensure the "products" table exists.`);
    }

    // 2. Seed reviews
    if (reviews.length > 0) {
      const dbReviews = reviews.map(mapReviewToDb);
      const { error: revError } = await client.from('reviews').upsert(dbReviews, { onConflict: 'id' });
      if (revError) {
        throw new Error(`Reviews table error: ${revError.message}. Ensure the "reviews" table exists.`);
      }
    }

    return { 
      success: true, 
      message: `Successfully synced ${products.length} products to live Supabase database!` 
    };
  } catch (err: any) {
    return { success: false, message: err.message || 'Seeding failed.' };
  }
}
