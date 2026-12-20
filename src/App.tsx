/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import {
  Search,
  ShoppingBag,
  X,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Filter,
  Star,
  CheckCircle2,
  Quote,
  Clock,
  Lock,
  AlertCircle,
  MessageSquare
} from 'lucide-react';
import { Product, CustomerReview, CartItem, Page, ReviewCategory } from './types';
import { ProductCard } from './components/ProductCard';
import { ReviewsCarousel } from './components/ReviewsCarousel';
import { ProductPage } from './components/ProductPage';
import { CatalogPage } from './components/CatalogPage';
import { CollectionsMenu } from './components/CollectionsMenu';
import { CollectionsIndex } from './components/CollectionsIndex';
import { findCollection, EKAAH_SUBCATEGORY } from './lib/collections';
import { EkaahPage } from './components/EkaahPage';
import { CheckoutPage } from './components/CheckoutPage';
import { ReturnsPolicy } from './components/ReturnsPolicy';
import { FREE_SHIPPING_MIN } from './lib/checkout';
import { HeroSlider, type HeroSlideView } from './components/HeroSlider';
import { fetchHeroSlides } from './services/hero';
import { SAREE_SUBCATEGORIES, BLOUSE_SUBCATEGORIES } from './lib/catalog';
import { supabase, getAuthLinkIntent } from './lib/supabase';
import { fetchStorefrontProducts } from './services/products';
import { fetchApprovedReviews, submitPublicReview } from './services/reviews';
import { hasErrors, validateReview } from './lib/validation';

// The admin panel is only downloaded when someone opens #admin.
const AdminApp = lazy(() => import('./admin/AdminApp'));

export default function App() {
  const [currentPage, setCurrentPage] = useState<Page>(() => (getAuthLinkIntent() ? 'admin' : 'home'));

  // The database is the single source of truth (no localStorage copies).
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [reviewsList, setReviewsList] = useState<CustomerReview[]>([]);
  const [isLoadingDb, setIsLoadingDb] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string>('');

  // Home page banner slides (managed in Admin -> Home banner).
  const [heroSlides, setHeroSlides] = useState<HeroSlideView[]>([]);
  const [heroLoaded, setHeroLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchHeroSlides().then((rows) => {
      if (!alive) return;
      setHeroSlides(rows.map((s) => ({ id: s.id, src: s.imageUrl, alt: s.alt || 'EKAM handloom saree', caption: s.caption })));
      setHeroLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const loadProducts = useCallback(async () => {
    const res = await fetchStorefrontProducts();
    if (res.ok) {
      setProductsList(res.data);
      setCatalogError('');
    } else {
      setCatalogError(res.error);
    }
  }, []);

  const loadReviews = useCallback(async () => {
    const res = await fetchApprovedReviews();
    if (res.ok) setReviewsList(res.data);
  }, []);

  // Initial load + realtime refresh. Bursts of change events (e.g. a bulk
  // update) are coalesced into a single refetch.
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadProducts(), loadReviews()]).finally(() => !cancelled && setIsLoadingDb(false));
    if (!supabase) return () => { cancelled = true; };

    let productTimer: ReturnType<typeof setTimeout> | undefined;
    let reviewTimer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel('storefront-catalog')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        clearTimeout(productTimer);
        productTimer = setTimeout(loadProducts, 400);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'product_images' }, () => {
        clearTimeout(productTimer);
        productTimer = setTimeout(loadProducts, 400);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => {
        clearTimeout(reviewTimer);
        reviewTimer = setTimeout(loadReviews, 400);
      })
      .subscribe();

    return () => {
      cancelled = true;
      clearTimeout(productTimer);
      clearTimeout(reviewTimer);
      supabase!.removeChannel(channel);
    };
  }, [loadProducts, loadReviews]);

  // Filters for subpages
  const [blouseTypeFilter, setBlouseTypeFilter] = useState<'all' | 'ready-made' | 'unstitched'>('all');
  
  // Selected shades for product cards (dynamic lookup)
  const [selectedShades, setSelectedShades] = useState<{ [productId: string]: number }>({});

  // Trousseau Wishlist
  const [favorites, setFavorites] = useState<{ [id: string]: boolean }>({});
  
  // Cart state - strictly real shoppers items, starts clean
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [includeFallPico, setIncludeFallPico] = useState(true);
  const [includeUnderskirt, setIncludeUnderskirt] = useState(false);
  const [includeGiftBox, setIncludeGiftBox] = useState(false);
  const [giftNote, setGiftNote] = useState('');

  // Search state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Reviews filter & modal state
  const [reviewFilter, setReviewFilter] = useState<'all' | 'bridal' | 'connoisseur' | 'international'>('all');
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const emptyReviewForm = { name: '', location: '', productId: '', rating: 5, quote: '', category: 'bridal' as ReviewCategory };
  const [newReviewForm, setNewReviewForm] = useState(emptyReviewForm);
  const [reviewFormError, setReviewFormError] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Modals
  // Product detail page: the id comes from the URL (#product/<id>).
  const [currentProductId, setCurrentProductId] = useState<string | null>(null);
  // Collection listing page (#collection/<slug>) and the header's Collections menu.
  const [currentCollectionSlug, setCurrentCollectionSlug] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSalonModalOpen, setIsSalonModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');

  // Sync hash routing if desired
  useEffect(() => {
    const handleHash = () => {
      setIsMenuOpen(false);
      const hash = window.location.hash.replace('#', '');
      // Coming back from a password-reset e-mail: stay on the admin page even after Supabase clears the hash.
      if (getAuthLinkIntent() && (hash === '' || hash === 'home' || hash.startsWith('admin') || /access_token|type=recovery|error/.test(hash))) {
        setCurrentPage('admin');
        return;
      }
      if (hash.startsWith('product/')) {
        setCurrentProductId(decodeURIComponent(hash.slice('product/'.length)));
        setCurrentPage('product');
        window.scrollTo({ top: 0 });
      } else if (hash.startsWith('collection/')) {
        setCurrentCollectionSlug(decodeURIComponent(hash.slice('collection/'.length)));
        setCurrentPage('collection');
        window.scrollTo({ top: 0 });
      } else if (hash === 'returns') {
        setCurrentPage('returns');
        window.scrollTo({ top: 0 });
      } else if (hash === 'checkout') {
        setCurrentPage('checkout');
        window.scrollTo({ top: 0 });
      } else if (hash === 'ekaah') {
        setCurrentPage('ekaah');
        window.scrollTo({ top: 0 });
      } else if (hash === 'collections') {
        setCurrentPage('collections');
        window.scrollTo({ top: 0 });
      } else if (hash === 'bestsellers') setCurrentPage('bestsellers');
      else if (hash === 'new-arrivals') setCurrentPage('new-arrivals');
      else if (hash === 'sarees') setCurrentPage('sarees');
      else if (hash === 'blouses') setCurrentPage('blouses');
      else if (hash === 'admin' || hash.startsWith('admin/')) setCurrentPage('admin');
      // Supabase password-recovery links arrive as #access_token=...&type=recovery
      else if (/type=recovery/.test(hash)) setCurrentPage('admin');
      else if (hash === 'home' || hash === '') setCurrentPage('home');
    };
    // On phones the landing page is Bestsellers. replaceState swaps the entry instead of
    // adding one, so the Back button does not bounce the visitor back into the redirect.
    // Only the bare address is redirected; direct links to products, categories or admin are left alone.
    const bareHash = window.location.hash.replace('#', '');
    if (!getAuthLinkIntent() && (bareHash === '' || bareHash === 'home') && window.matchMedia('(max-width: 767px)').matches) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + '#bestsellers');
    }
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const navigateTo = (page: Page) => {
    setCurrentPage(page);
    window.location.hash = page === 'home' ? '' : page;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Reset page specific filters
    setBlouseTypeFilter('all');
  };

  const openCollection = (slug: string) => {
    setIsMenuOpen(false);
    window.location.hash = 'collection/' + encodeURIComponent(slug);
  };

  // Escape closes the Collections menu.
  useEffect(() => {
    if (!isMenuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isMenuOpen]);

  const openProduct = (product: Product) => {
    window.location.hash = 'product/' + encodeURIComponent(product.id);
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), 3200);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // reviewsList contains approved reviews only (filtered by the query and by RLS).
  const filteredReviews = reviewFilter === 'all'
    ? reviewsList
    : reviewsList.filter(r => r.category === reviewFilter);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingReview) return;
    const errs = validateReview(newReviewForm);
    if (hasErrors(errs)) {
      setReviewFormError(Object.values(errs)[0]);
      return;
    }
    const product = productsList.find(p => p.id === newReviewForm.productId);
    setReviewFormError('');
    setIsSubmittingReview(true);
    const res = await submitPublicReview({
      ...newReviewForm,
      productId: product?.id ?? null,
      productName: product?.name,
    });
    setIsSubmittingReview(false);
    if (!res.ok) {
      setReviewFormError(res.error);
      return;
    }
    setIsReviewModalOpen(false);
    setNewReviewForm(emptyReviewForm);
    triggerToast('Thank you! Your review will appear once it has been approved.');
  };

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !favorites[id];
    setFavorites(prev => ({ ...prev, [id]: next }));
    triggerToast(next ? 'Saved to Wishlist' : 'Removed from Wishlist');
  };

  const addToCart = (product: Product, shadeIndex: number = 0) => {
    if (!product.inStock) {
      triggerToast(`${product.name} is currently out of stock`);
      return;
    }
    setCart(prev => {
      const shade = product.shades[shadeIndex] || product.shades[0] || '';
      const existing = prev.find(item => item.product.id === product.id && item.selectedShade === shade);
      if (existing) {
        return prev.map(item => 
          item.product.id === product.id && item.selectedShade === shade 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      }
      return [...prev, { product, selectedShade: shade, quantity: 1 }];
    });
    triggerToast(`Added ${product.name} to Bag`);
    setIsCartOpen(true);
  };

  const updateQuantity = (index: number, delta: number) => {
    // Immutable update (the previous version mutated the item in state).
    setCart(prev =>
      prev
        .map((item, i) => (i === index ? { ...item, quantity: item.quantity + delta } : item))
        .filter(item => item.quantity > 0)
    );
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const addOnsTotal = (includeUnderskirt ? 650 : 0) + (includeGiftBox ? 250 : 0);
  const finalTotal = cartSubtotal + addOnsTotal;

  // Only products tagged by admin as bestsellers
  const bestsellersList = productsList.filter(p => p.isBestseller);

  const getPageProducts = () => {
    let list: Product[] = [];
    if (currentPage === 'new-arrivals') {
      list = productsList.filter(p => p.isNewArrival);
    } else if (currentPage === 'sarees') {
      list = productsList.filter(p => p.category === 'sarees');
    } else if (currentPage === 'blouses') {
      list = productsList.filter(p => p.category === 'blouses');
    } else {
      // Bestsellers page and the Home page's bestseller section
      list = bestsellersList;
    }

    // Header search box
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.subCategory || '').toLowerCase().includes(q) ||
        p.fabric.toLowerCase().includes(q) ||
        p.shadeLabels.some(l => l.toLowerCase().includes(q))
      );
    }

    return list;
  };
  const displayedProducts = getPageProducts();

  const runningAds = [
    { prefix: "NEW ARRIVALS", highlight: "EXPLORE THE 2026 COLLECTION", action: () => navigateTo('new-arrivals') },
    { prefix: "FREE SHIPPING", highlight: "ON ORDERS ABOVE \u20B91,999", action: () => setIsCartOpen(true) },
    { prefix: "READY TO WEAR", highlight: "FREE FALL & PICO STITCHING", action: () => setIsCartOpen(true) },
    { prefix: "100% GENUINE PRODUCTS", highlight: "HANDPICKED FROM ACROSS INDIA", action: () => navigateTo('sarees') },
    { prefix: "PERSONAL STYLING", highlight: "BOOK FREE VIDEO CONSULTATION", action: () => setIsSalonModalOpen(true) },
    { prefix: "MATCHING BLOUSES", highlight: "READY-MADE & UNSTITCHED", action: () => navigateTo('blouses') },
    { prefix: "ETHICALLY SOURCED", highlight: "FROM WEAVERS & ARTISANS ACROSS INDIA", action: () => navigateTo('sarees') },
  ];

  // Admin panel (lazy-loaded). Authorization is enforced by the database, not by this route.
  if (currentPage === 'admin') {
    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm text-charcoal/60">Loading admin…</div>}>
        <AdminApp
          onExit={() => {
            navigateTo('home');
            // Pick up catalogue changes made in the admin panel.
            loadProducts();
            loadReviews();
          }}
        />
      </Suspense>
    );
  }

  const renderEmptyState = (categoryTitle: string = 'Catalogue') => {
    if (isLoadingDb) {
      return (
        <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 my-6" role="status" aria-label="Loading products">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="aspect-[3/4] rounded-2xl bg-[#ECE4D8] animate-pulse" />
          ))}
        </div>
      );
    }
    if (catalogError) {
      return (
        <div className="col-span-full py-12 px-6 bg-white/80 border border-gold/40 rounded-3xl text-center my-6">
          <AlertCircle className="w-6 h-6 mx-auto mb-3 text-burgundy" />
          <p className="text-sm text-charcoal/80 mb-4">We couldn't load the collection right now.</p>
          <button
            onClick={() => { setIsLoadingDb(true); loadProducts().finally(() => setIsLoadingDb(false)); }}
            className="px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs uppercase tracking-[0.2em] border border-gold/50 cursor-pointer"
          >
            Try again
          </button>
        </div>
      );
    }
    return (
      <div className="col-span-full py-16 px-6 sm:px-12 bg-white/80 border border-gold/40 rounded-3xl text-center shadow-xs backdrop-blur-xs my-6">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gold/10 border border-gold/40 flex items-center justify-center text-gold">
          <Sparkles className="w-7 h-7" />
        </div>
        <div className="flex items-center justify-center gap-2 mb-2">
          <span className="text-[10px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold">
            NEW COLLECTION COMING SOON
          </span>
        </div>
        <h3 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal mb-3">
          No Products in {categoryTitle} Yet
        </h3>
        <p className="text-xs sm:text-sm text-charcoal/70 max-w-lg mx-auto leading-relaxed font-light">
          New sarees and handcrafted designs will be listed here soon.
        </p>
      </div>
    );
  };

  return (
    <div className="bg-oatmeal text-charcoal font-sans selection:bg-gold/30 selection:text-burgundy min-h-screen relative flex flex-col justify-between">
      {/* Toast Notification */}
      {toastMessage && (
        <div role="status" className="fixed top-[max(1rem,env(safe-area-inset-top))] left-4 right-4 sm:left-auto sm:right-6 sm:top-6 sm:max-w-md z-[60] bg-[#2A0D11] text-[#FAF4ED] px-5 py-3 rounded-2xl sm:rounded-full text-[11px] sm:text-xs font-medium tracking-[0.12em] sm:tracking-[0.16em] leading-relaxed uppercase border border-gold/40 shadow-2xl flex items-center gap-2 animate-fade-in">
          <span>{toastMessage}</span>
        </div>
      )}

      <div>
        {/* BEGIN: RunningAdsBanner */}
        <div 
          className="bg-burgundy text-[#E8D9C8] text-[9.5px] sm:text-[10.5px] tracking-[0.22em] uppercase py-2 border-b border-gold/30 relative z-50 shadow-xs overflow-hidden select-none group" 
          data-purpose="running-ads-banner"
          title="Curated Royal Announcements · Pauses on hover"
        >
          <div className="animate-marquee flex items-center whitespace-nowrap">
            {[...runningAds, ...runningAds].map((ad, idx) => (
              <div 
                key={idx} 
                onClick={ad.action}
                className="flex items-center gap-3.5 mx-6 sm:mx-8 hover:text-white transition-colors cursor-pointer"
              >
                <span className="w-1 h-1 rounded-full bg-gold/80 shrink-0" aria-hidden="true"></span>
                <span className="font-normal font-sans tracking-[0.22em] text-[#EADCCE]">
                  {ad.prefix} &nbsp;·&nbsp; <span className="gold-luminous-text font-semibold">{ad.highlight}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
        {/* END: RunningAdsBanner */}

        {/* Click-away layer for the Collections menu (sits under the sticky header) */}
        {isMenuOpen && <div className="fixed inset-0 z-30" onClick={() => setIsMenuOpen(false)} aria-hidden="true" />}

        {/* BEGIN: MainHeader */}
        <header className="w-full border-b border-gold/30 sticky top-0 bg-oatmeal/95 backdrop-blur-md z-40 transition-colors shadow-xs" data-purpose="site-navigation">
          <div className="border-b border-gold/20">
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-12 py-2 sm:py-3 flex items-center justify-between gap-3">
              {/* Left Zone: tagline */}
              <div className="hidden md:flex flex-1 items-center gap-2 min-w-0 pr-3">
                <span className="gold-metallic-text font-serif italic text-[12px] lg:text-[14px] leading-snug tracking-wide font-medium">Tradition, Artistry &amp; Elegance &ndash; Curated for You</span>
              </div>
              
              {/* Center Zone: Prominent EKAM Wordmark in classic black */}
              <div className="flex-shrink-0 text-center md:px-4">
                <button 
                  onClick={() => navigateTo('home')}
                  className="font-serif text-[26px] sm:text-4xl md:text-[42px] tracking-[0.32em] sm:tracking-[0.45em] uppercase text-black hover:text-[#8E6C29] transition-colors inline-block pl-3 leading-none cursor-pointer"
                >
                  EKAM
                </button>
              </div>

              {/* Right Zone: Search & Bag with Gold Accents */}
              <div className="md:flex-1 flex items-center justify-end gap-3.5 sm:gap-6 text-[10px] sm:text-[10.5px] tracking-[0.18em] uppercase font-medium text-charcoal/80">
                <button 
                  onClick={() => setIsSearchOpen(!isSearchOpen)}
                  aria-label="Search Collection" 
                  className="hover:text-gold-dark transition-colors flex items-center gap-1.5 group py-2.5 sm:py-1 px-0.5 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5 stroke-[1.5] group-hover:scale-110 group-hover:text-gold-dark transition-transform" />
                  <span className="hidden sm:inline text-[9.5px] tracking-[0.18em]">Search</span>
                </button>
                <button 
                  onClick={() => setIsCartOpen(true)}
                  className="flex items-center gap-2 group py-2.5 sm:py-1 px-0.5 cursor-pointer" 
                  aria-label="Open Shopping Bag"
                >
                  <ShoppingBag className="w-3.5 h-3.5 stroke-[1.5] group-hover:text-gold-dark transition-colors" />
                  <span className="hover:text-gold-dark transition-colors text-[9.5px] tracking-[0.18em] hidden sm:inline">Bag</span>
                  <span className="bg-burgundy text-gold-light text-[8.5px] font-sans font-medium px-2 py-0.5 rounded-full inline-flex items-center justify-center min-w-[18px] border border-gold/50 shadow-xs">
                    {cartCount}
                  </span>
                </button>
                <button 
                  onClick={() => navigateTo('admin')}
                  aria-label="Admin Panel" 
                  className="hover:text-gold-dark transition-colors flex items-center gap-1.5 group py-2.5 sm:py-1 px-0.5 cursor-pointer text-charcoal/70 border-l border-gold/30 pl-3 sm:pl-4"
                  title="Admin Panel"
                >
                  <Lock className="w-3.5 h-3.5 stroke-[1.5] group-hover:scale-110 group-hover:text-gold-dark transition-transform" />
                  <span className="hidden sm:inline text-[9.5px] tracking-[0.18em]">Admin</span>
                </button>
              </div>
            </div>
          </div>

          {/* Search Bar Drawer */}
          {isSearchOpen && (
            <div className="border-b border-gold/30 bg-oatmeal px-4 sm:px-6 py-2.5 animate-fade-in shadow-inner">
              <div className="max-w-[700px] mx-auto flex items-center gap-3">
                <Search className="w-4 h-4 text-gold-dark" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by weave, shade, fabric (e.g. Katan, Tanchoi, Indigo, Organza, Blouse)..."
                  className="flex-1 min-w-0 bg-transparent text-xs tracking-wider border-0 focus:ring-0 focus:outline-none placeholder:text-charcoal/40 font-sans"
                  autoFocus
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="text-charcoal/40 hover:text-charcoal text-xs cursor-pointer">
                    Clear
                  </button>
                )}
                <button onClick={() => setIsSearchOpen(false)} className="text-charcoal/60 hover:text-burgundy ml-2 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Navigation Category Bar: Opens new pages */}
          <nav aria-label="Shop categories" className="max-w-[1400px] mx-auto sm:px-6 lg:px-12 overflow-x-auto scrollbar-none">
            <div className="flex items-center w-max mx-auto gap-7 sm:gap-10 md:gap-14 px-5 sm:px-0 py-1 sm:py-2.5 text-[10px] sm:text-[10.5px] tracking-[0.22em] uppercase font-medium text-charcoal/80">
              <button 
                onClick={() => navigateTo('home')}
                className={`shrink-0 whitespace-nowrap transition-colors duration-200 py-2 sm:py-0.5 border-b-2 cursor-pointer ${currentPage === 'home' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                Home
              </button>
              <button 
                onClick={() => navigateTo('bestsellers')}
                className={`shrink-0 whitespace-nowrap transition-colors duration-200 py-2 sm:py-0.5 border-b-2 flex items-center gap-1 cursor-pointer ${currentPage === 'bestsellers' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                <span>Bestsellers</span>
                
              </button>
              <button
                type="button"
                onClick={() => setIsMenuOpen((o) => !o)}
                aria-expanded={isMenuOpen}
                aria-controls="collections-menu"
                className={`shrink-0 whitespace-nowrap transition-colors duration-200 py-2 sm:py-0.5 border-b-2 flex items-center gap-1.5 cursor-pointer ${isMenuOpen || currentPage === 'collections' || currentPage === 'collection' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                <span>Collections</span>
                <ChevronDown className={`w-2.5 h-2.5 opacity-60 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              <button 
                onClick={() => navigateTo('new-arrivals')}
                className={`shrink-0 whitespace-nowrap transition-colors duration-200 py-2 sm:py-0.5 border-b-2 cursor-pointer ${currentPage === 'new-arrivals' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                New Arrivals
              </button>
              <button 
                onClick={() => navigateTo('sarees')}
                className={`shrink-0 whitespace-nowrap transition-colors duration-200 py-2 sm:py-0.5 border-b-2 flex items-center gap-1.5 cursor-pointer ${currentPage === 'sarees' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                <span>Sarees</span>
                <ChevronDown className="w-2.5 h-2.5 opacity-60" />
              </button>
              <button 
                onClick={() => navigateTo('blouses')}
                className={`shrink-0 whitespace-nowrap transition-colors duration-200 py-2 sm:py-0.5 border-b-2 flex items-center gap-1.5 cursor-pointer ${currentPage === 'blouses' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                <span>Blouses</span>
                <ChevronDown className="w-2.5 h-2.5 opacity-60" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('ekaah')}
                className={`shrink-0 whitespace-nowrap transition-colors duration-200 py-2 sm:py-0.5 border-b-2 cursor-pointer tracking-[0.3em] ${currentPage === 'ekaah' ? 'border-gold text-burgundy font-semibold' : 'border-transparent text-gold-dark hover:text-burgundy hover:border-gold/40'}`}
              >
                Ekaah
              </button>
            </div>
          </nav>
          {isMenuOpen && (
            <CollectionsMenu
              onSelect={openCollection}
              onBrowseAll={() => { setIsMenuOpen(false); navigateTo('collections'); }}
            />
          )}
        </header>
        {/* END: MainHeader */}


        {/* -------------------- VIEW 1: HOME PAGE (ONLY BESTSELLERS DISPLAYED) -------------------- */}
        {currentPage === 'home' && (
          <>
            {/* BEGIN: HeroSection */}
            <section className="relative overflow-hidden pt-4 pb-6 sm:pt-5 sm:pb-7 lg:pt-5 lg:pb-7 border-b border-gold/30" data-purpose="hero-banner">
              <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  {/* Left Column: Simple Editorial Copy & CTAs (Cols 1-7) */}
                  <div className="lg:col-span-7 flex flex-col justify-center pr-0 lg:pr-4" data-purpose="hero-copy">
                    <div className="flex items-center gap-3 text-burgundy text-[9px] sm:text-[9.5px] tracking-[0.28em] font-medium uppercase mb-3.5 sm:mb-4">
                      <span className="w-10 h-[1.5px] bg-gradient-to-r from-gold to-gold-light"></span>
                      <span className="text-gold-dark font-sans tracking-[0.3em] font-semibold">PURE HANDMADE SILK &nbsp;·&nbsp; 2026 COLLECTION</span>
                    </div>
                    <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl lg:text-[68px] xl:text-[76px] leading-[0.96] text-[#241718] font-normal tracking-tight mb-4 sm:mb-5">
                      Handmade with care,<br />
                      <span className="font-serif italic font-light gold-metallic-text">made to cherish forever.</span>
                    </h1>
                    <p className="text-charcoal/70 text-xs sm:text-[14px] lg:text-[15px] max-w-xl font-light leading-relaxed mb-5 sm:mb-6">
                      Authentic pure silk Banarasi sarees, hand-made by skilled artisans in Varanasi. Soft, lightweight, and finished with pure zari for weddings, celebrations, and festive moments.
                    </p>
                    <div className="flex flex-wrap items-center gap-3.5 sm:gap-4 mb-6 sm:mb-7">
                      <button 
                        onClick={() => navigateTo('sarees')}
                        className="inline-flex items-center justify-center gap-2.5 px-7 sm:px-8 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-[10px] sm:text-[10.5px] font-medium tracking-[0.2em] uppercase transition-all duration-300 shadow-[0_4px_20px_rgba(197,155,75,0.25)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.4)] border border-gold/50 hover:border-gold group cursor-pointer" 
                      >
                        <span>Explore Sarees</span>
                        <span className="transition-transform group-hover:translate-x-1.5 text-gold-light font-bold">⟶</span>
                      </button>
                      <button 
                        onClick={() => navigateTo('new-arrivals')}
                        className="inline-flex items-center justify-center px-6 sm:px-7 py-3 text-[10px] sm:text-[10.5px] font-medium tracking-[0.2em] uppercase text-charcoal hover:text-burgundy border border-gold/40 hover:border-gold bg-white/40 rounded-full transition-all cursor-pointer shadow-2xs"
                      >
                        New Arrivals
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-3 sm:gap-5 pt-4 sm:pt-5 border-t border-gold/30 max-w-lg" data-purpose="provenance-metrics">
                      <div>
                        <p className="font-serif text-xl min-[400px]:text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight leading-none mb-1 flex items-baseline gap-1">
                          <span className="gold-metallic-text font-serif">100%</span>
                        </p>
                        <p className="text-[9px] sm:text-[10px] text-charcoal/60 tracking-[0.16em] uppercase leading-tight font-sans">Genuine Products</p>
                      </div>
                      <div>
                        <p className="font-serif text-xl min-[400px]:text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight leading-none mb-1 flex items-baseline gap-1">
                          <span className="gold-metallic-text font-serif">Handmade</span>
                        </p>
                        <p className="text-[9px] sm:text-[10px] text-charcoal/60 tracking-[0.16em] uppercase leading-tight font-sans">Traditional Craft</p>
                      </div>
                      <div>
                        <p className="font-serif text-xl min-[400px]:text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight leading-none mb-1 flex items-baseline gap-1">
                          <span className="gold-metallic-text font-serif">Direct</span>
                        </p>
                        <p className="text-[9px] sm:text-[10px] text-charcoal/60 tracking-[0.16em] uppercase leading-tight font-sans">From Varanasi Artisans</p>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Hero Visual Arch Artwork (Cols 8-12) */}
                  <div className={`lg:col-span-5 relative flex justify-center items-center ${heroLoaded && heroSlides.length === 0 ? 'hidden' : ''}`} data-purpose="hero-artwork-composition">
                    {heroSlides.length > 0 ? (
                      <HeroSlider slides={heroSlides} />
                    ) : !heroLoaded ? (
                      // Empty arch while the banner photos load, so the page does not jump.
                      <div aria-hidden="true" className="w-full max-w-[340px] sm:max-w-[380px] lg:max-w-[400px] h-[400px] sm:h-[450px] lg:h-[480px] arch-mask border-4 border-[#DFC694] ring-2 ring-gold/40 ring-offset-4 ring-offset-oatmeal bg-[#ECE4D8] animate-pulse" />
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
            {/* END: HeroSection */}

            {/* BEGIN: BestsellerSection (ONLY section on Home page as requested) */}
            <section className="py-14 lg:py-20 max-w-[1400px] mx-auto px-6 lg:px-12" id="bestsellers" data-purpose="bestseller-catalog">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 pb-4 border-b border-gold/30">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] tracking-[0.3em] uppercase text-gold-dark font-medium font-sans">
                      FEATURED COLLECTION
                    </span>
                  </div>
                  <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#241718] font-normal">
                    Our Bestselling <span className="italic gold-metallic-text font-serif font-light">Sarees</span>
                  </h2>
                </div>
                
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => navigateTo('sarees')}
                    className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-medium text-burgundy hover:text-gold-dark transition-colors group cursor-pointer"
                  >
                    <span>View All Sarees</span>
                    <span className="group-hover:translate-x-1 transition-transform text-gold">⟶</span>
                  </button>
                </div>
              </div>

              {/* Real Products Bestseller Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7 lg:gap-8">
                {(bestsellersList.length > 0 ? bestsellersList : productsList.slice(0, 4)).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    selectedShadeIndex={selectedShades[product.id] || 0}
                    onSelectShade={(sIdx) => setSelectedShades(prev => ({ ...prev, [product.id]: sIdx }))}
                    isFavorite={!!favorites[product.id]}
                    onToggleFavorite={(e) => toggleFavorite(product.id, e)}
                    onQuickView={() => openProduct(product)}
                    onAddToCart={() => addToCart(product, selectedShades[product.id] || 0)}
                  />
                ))}
                {productsList.length === 0 && renderEmptyState('Bestseller Sarees')}
              </div>

              {/* Category Quick Routes Cards with Gold Trim */}
              <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 pt-10 border-t border-gold/30">
                <div 
                  onClick={() => navigateTo('new-arrivals')}
                  className="p-6 rounded-2xl bg-white/70 border border-gold/30 hover:border-gold transition-all cursor-pointer group hover:shadow-[0_8px_30px_rgba(197,155,75,0.18)]"
                >
                  <span className="text-[9px] uppercase tracking-[0.24em] text-gold-dark font-semibold block mb-2">NEW ARRIVALS</span>
                  <h4 className="font-serif text-2xl text-charcoal group-hover:text-burgundy transition-colors mb-2">
                    The <span className="gold-metallic-text italic font-serif">New Season</span> Collection
                  </h4>
                  <p className="text-xs text-charcoal/70 leading-relaxed mb-4">Discover our newest pure silk sarees and handcrafted designs just added to the store.</p>
                  <span className="text-xs uppercase tracking-widest text-burgundy font-medium flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                    Explore New Arrivals <span className="text-gold">⟶</span>
                  </span>
                </div>

                <div 
                  onClick={() => navigateTo('sarees')}
                  className="p-6 rounded-2xl bg-white/70 border border-gold/30 hover:border-gold transition-all cursor-pointer group hover:shadow-[0_8px_30px_rgba(197,155,75,0.18)]"
                >
                  <span className="text-[9px] uppercase tracking-[0.24em] text-gold-dark font-semibold block mb-2">PURE SILK SAREES</span>
                  <h4 className="font-serif text-2xl text-charcoal group-hover:text-burgundy transition-colors mb-2">
                    The Saree <span className="gold-metallic-text italic font-serif">Collection</span>
                  </h4>
                  <p className="text-xs text-charcoal/70 leading-relaxed mb-4">Handpicked sarees in weaves, prints and embroidery from across India.</p>
                  <span className="text-xs uppercase tracking-widest text-burgundy font-medium flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                    Explore All Sarees <span className="text-gold">⟶</span>
                  </span>
                </div>

                <div 
                  onClick={() => navigateTo('blouses')}
                  className="p-6 rounded-2xl bg-white/70 border border-gold/30 hover:border-gold transition-all cursor-pointer group hover:shadow-[0_8px_30px_rgba(197,155,75,0.18)]"
                >
                  <span className="text-[9px] uppercase tracking-[0.24em] text-gold-dark font-semibold block mb-2">BLOUSES &amp; FABRICS</span>
                  <h4 className="font-serif text-2xl text-charcoal group-hover:text-burgundy transition-colors mb-2">
                    Ready-Made &amp; <span className="gold-metallic-text italic font-serif">Unstitched</span> Blouses
                  </h4>
                  <p className="text-xs text-charcoal/70 leading-relaxed mb-4">Ready-to-wear blouses with soft lining and unstitched fabric pieces for custom tailoring.</p>
                  <span className="text-xs uppercase tracking-widest text-burgundy font-medium flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                    Explore Blouses <span className="text-gold">⟶</span>
                  </span>
                </div>
              </div>
            </section>
            {/* END: BestsellerSection */}

            {/* ==================== CUSTOMER REVIEWS & HEIRLOOM DIARIES SECTION ==================== */}
            <section data-purpose="customer-reviews-section" className="py-14 sm:py-20 lg:py-24 border-t border-gold/30 bg-gradient-to-b from-[#FAF7F2] via-white/80 to-[#FAF7F2] relative overflow-hidden">
              {/* Decorative subtle ambient gold glow */}
              <div className="absolute top-0 right-1/4 w-96 h-96 bg-gold/5 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-burgundy/5 rounded-full blur-3xl pointer-events-none" />

              <div className="max-w-[1400px] mx-auto px-6 lg:px-12 relative z-10">
                {/* Section Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-12">
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-[10px] tracking-[0.3em] uppercase text-gold-dark font-sans font-semibold">
                        CUSTOMER REVIEWS &amp; STORIES
                      </span>
                    </div>
                    <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-charcoal font-normal tracking-tight leading-tight">
                      Loved by our customers, <br className="hidden sm:inline" />
                      <span className="italic gold-metallic-text font-serif font-light">made to last a lifetime</span>
                    </h2>
                    <p className="mt-4 text-xs sm:text-sm text-charcoal/70 leading-relaxed font-light max-w-xl">
                      Read authentic reviews from women and families across India and worldwide who wear our pure silk Banarasi sarees for weddings, family occasions, and special celebrations.
                    </p>
                  </div>

                  {/* Trust badge & CTA */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-5 rounded-2xl bg-white/95 border border-gold/40 shadow-[0_10px_30px_rgba(197,155,75,0.12)]">
                    <div className="sm:border-r border-gold/30 sm:pr-5">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="font-serif text-3xl font-medium text-charcoal">4.96</span>
                        <span className="text-xs text-charcoal/50">/ 5.0</span>
                      </div>
                      <div className="flex items-center gap-1 text-gold mb-1">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-gold text-gold" />
                        ))}
                      </div>
                      <span className="text-[10px] tracking-wider uppercase text-charcoal/60 font-sans block">
                        1,480+ Verified Reviews
                      </span>
                    </div>
                    <button
                      onClick={() => setIsReviewModalOpen(true)}
                      className="px-5 py-3 rounded-full bg-burgundy hover:bg-[#581720] text-[#FAF6F0] text-xs uppercase tracking-widest font-medium transition-all shadow-md hover:shadow-lg border border-gold/40 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <span>Write a Review</span>
                      <ArrowRight className="w-3.5 h-3.5 text-gold-light" />
                    </button>
                  </div>
                </div>

                {/* Category Filters for Reviews */}
                <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-none mb-10 border-b border-gold/20">
                  {[
                    { id: 'all', label: 'All Reviews' },
                    { id: 'bridal', label: 'Bridal Sarees' },
                    { id: 'connoisseur', label: 'Silk Collectors' },
                    { id: 'international', label: 'International Orders' },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setReviewFilter(tab.id as any)}
                      className={`px-4 py-2 rounded-full text-xs uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                        reviewFilter === tab.id
                          ? 'bg-burgundy text-[#FAF6F0] shadow-sm border border-gold/50'
                          : 'bg-white/70 text-charcoal/70 hover:text-charcoal hover:bg-white border border-gold/30'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Reviews banner (auto-scrolling, pauses on hover) */}
                {filteredReviews.length > 0 ? (
                  <ReviewsCarousel reviews={filteredReviews} />
                ) : (
                  <div className="py-14 px-6 bg-white/80 border border-gold/30 rounded-3xl text-center shadow-xs">
                    <div className="w-12 h-12 rounded-full bg-gold/10 border border-gold/40 flex items-center justify-center mx-auto mb-3 text-gold">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <h4 className="font-serif text-2xl text-charcoal font-normal mb-1">No Reviews Yet</h4>
                    <p className="text-xs text-charcoal/60 max-w-md mx-auto mb-5 leading-relaxed font-light">
                      Be the first to share your experience with our handcrafted pure silk collection.
                    </p>
                    <button
                      onClick={() => setIsReviewModalOpen(true)}
                      className="px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium uppercase tracking-wider border border-gold/40 cursor-pointer shadow-xs transition-colors"
                    >
                      Write a Review
                    </button>
                  </div>
                )}

                {/* Trust Metrics Bar */}
                <div className="mt-14 p-6 rounded-2xl bg-white/70 border border-gold/30 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                  <div className="p-2">
                    <span className="text-gold-dark text-[10px] tracking-[0.18em] block mb-1">100%</span>
                    <h5 className="font-serif text-sm sm:text-base text-charcoal font-medium">100% Genuine Products</h5>
                    <p className="text-[10px] text-charcoal/60 mt-0.5">Every piece checked before it ships</p>
                  </div>
                  <div className="p-2 border-l border-gold/20">
                    <span className="text-gold-dark text-[10px] tracking-[0.18em] block mb-1">HANDMADE</span>
                    <h5 className="font-serif text-sm sm:text-base text-charcoal font-medium">From Across India</h5>
                    <p className="text-[10px] text-charcoal/60 mt-0.5">Authentic artisan craftsmanship</p>
                  </div>
                  <div className="p-2 border-l-0 md:border-l border-gold/20">
                    <span className="text-gold-dark text-[10px] tracking-[0.18em] block mb-1">FREE FINISHING</span>
                    <h5 className="font-serif text-sm sm:text-base text-charcoal font-medium">Free Fall &amp; Pico</h5>
                    <p className="text-[10px] text-charcoal/60 mt-0.5">Ready to wear right out of the box</p>
                  </div>
                  <div className="p-2 border-l border-gold/20">
                    <span className="text-gold-dark text-[10px] tracking-[0.18em] block mb-1">SHIPPING</span>
                    <h5 className="font-serif text-sm sm:text-base text-charcoal font-medium">Free Above {'\u20B9'}1,999</h5>
                    <p className="text-[10px] text-charcoal/60 mt-0.5">Delivered in protective packaging</p>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* -------------------- LISTING PAGES: bestsellers, new arrivals, sarees, blouses -------------------- */}
        {(currentPage === 'bestsellers' || currentPage === 'new-arrivals' || currentPage === 'sarees' || currentPage === 'blouses') && (() => {
          const config = {
            bestsellers: {
              breadcrumb: 'Bestsellers',
              eyebrow: 'Curated by store admin',
              title: <>Bestsellers <span className="italic gold-metallic-text font-serif font-light">Collection</span></>,
              description: 'Our most celebrated and favored creations. Only products tagged as Bestsellers by store administration are presented here.',
              empty: 'Bestsellers',
            },
            'new-arrivals': {
              breadcrumb: 'New Arrivals',
              eyebrow: undefined,
              title: <>New Arrivals <span className="italic gold-metallic-text font-serif font-light">Collection</span></>,
              description: 'Explore our latest collection of handcrafted pure silk Banarasi sarees and blouses, made with care by skilled artisans in Varanasi.',
              empty: 'New Arrivals',
            },
            sarees: {
              breadcrumb: 'All Sarees',
              eyebrow: undefined,
              title: <>The Pure Silk <span className="italic gold-metallic-text font-serif font-light">Sarees Collection</span></>,
              description: 'Each saree is handcrafted with pure silk and traditional zari work. Made to be cherished and worn across weddings, celebrations, and festive occasions.',
              empty: 'Sarees',
            },
            blouses: {
              breadcrumb: 'Blouses',
              eyebrow: undefined,
              title: <>Blouses <span className="italic gold-metallic-text font-serif font-light">&amp; Fabrics</span></>,
              description: 'Tailored with pure mulmul linings and generous seam allowances, or selected as raw unstitched cloth pieces for custom designer ateliers.',
              empty: 'Blouses',
            },
          }[currentPage];
          const blouseLabel = (v: string) => (v === 'ready-made' ? 'Ready-made tailored' : v === 'unstitched' ? 'Unstitched cloth pieces' : v);
          return (
            <CatalogPage
              key={`${currentPage}:${currentPage === 'blouses' ? blouseTypeFilter : ''}`}
              products={displayedProducts}
              breadcrumb={config.breadcrumb}
              eyebrow={config.eyebrow}
              title={config.title}
              description={config.description}
              categoryHeading={currentPage === 'blouses' ? 'Type' : 'Category'}
              categoryLabel={currentPage === 'blouses' ? blouseLabel : undefined}
 knownCategories={currentPage === 'blouses' ? BLOUSE_SUBCATEGORIES : SAREE_SUBCATEGORIES}
              initialCategory={currentPage === 'blouses' && blouseTypeFilter !== 'all' ? blouseTypeFilter : undefined}
              emptyState={<div className="grid">{renderEmptyState(config.empty)}</div>}
              onHome={() => navigateTo('home')}
              renderCard={(product) => (
                <ProductCard
                  product={product}
                  selectedShadeIndex={selectedShades[product.id] || 0}
                  onSelectShade={(sIdx) => setSelectedShades(prev => ({ ...prev, [product.id]: sIdx }))}
                  isFavorite={!!favorites[product.id]}
                  onToggleFavorite={(e) => toggleFavorite(product.id, e)}
                  onQuickView={() => openProduct(product)}
                  onAddToCart={() => addToCart(product, selectedShades[product.id] || 0)}
                />
              )}
            />
          );
        })()}
        {/* -------------------- RETURNS & EXCHANGE POLICY -------------------- */}
        {currentPage === 'returns' && <ReturnsPolicy onHome={() => navigateTo('home')} />}

        {/* -------------------- CHECKOUT -------------------- */}
        {currentPage === 'checkout' && (
          <CheckoutPage
            cart={cart}
            extras={{
              fallPico: includeFallPico,
              underskirt: includeUnderskirt,
              giftBox: includeGiftBox,
              giftNote,
              subtotal: cartSubtotal,
              addOns: addOnsTotal,
              total: finalTotal,
            }}
            onEditBag={() => setIsCartOpen(true)}
            onContinueShopping={() => navigateTo('sarees')}
            onHome={() => navigateTo('home')}
            onPlaced={() => {
              setCart([]);
              setGiftNote('');
            }}
          />
        )}

        {/* -------------------- EKAAH: UNIQUELY YOU -------------------- */}
        {currentPage === 'ekaah' && (
          <EkaahPage
            products={productsList.filter((p) => p.subCategory === EKAAH_SUBCATEGORY)}
            onOpen={openProduct}
            onBrowseSarees={() => navigateTo('sarees')}
          />
        )}
        {/* -------------------- COLLECTIONS INDEX -------------------- */}
        {currentPage === 'collections' && (
          <CollectionsIndex products={productsList} onOpen={openCollection} onHome={() => navigateTo('home')} />
        )}

        {/* -------------------- ONE COLLECTION -------------------- */}
        {currentPage === 'collection' && (() => {
          const item = findCollection(currentCollectionSlug);
          if (!item) {
            return (
              <section className="max-w-[1400px] mx-auto px-6 lg:px-12 py-20 text-center">
                <h1 className="font-serif text-3xl sm:text-4xl text-charcoal font-normal mb-2">We could not find that collection</h1>
                <p className="text-sm text-charcoal/60 mb-6">The link may be out of date.</p>
                <button
                  onClick={() => navigateTo('collections')}
                  className="px-7 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs uppercase tracking-[0.2em] border border-gold/50 cursor-pointer"
                >
                  Browse all collections
                </button>
              </section>
            );
          }
          return (
            <CatalogPage
              key={`collection:${item.slug}`}
              products={productsList.filter((p) => p.collections.includes(item.slug))}
              breadcrumb={item.name}
              eyebrow={item.group.title}
              title={item.name}
              description={item.description}
              knownCategories={SAREE_SUBCATEGORIES}
              emptyState={<div className="grid">{renderEmptyState(item.name)}</div>}
              onHome={() => navigateTo('home')}
              renderCard={(product) => (
                <ProductCard
                  product={product}
                  selectedShadeIndex={selectedShades[product.id] || 0}
                  onSelectShade={(sIdx) => setSelectedShades(prev => ({ ...prev, [product.id]: sIdx }))}
                  isFavorite={!!favorites[product.id]}
                  onToggleFavorite={(e) => toggleFavorite(product.id, e)}
                  onQuickView={() => openProduct(product)}
                  onAddToCart={() => addToCart(product, selectedShades[product.id] || 0)}
                />
              )}
            />
          );
        })()}
        {/* -------------------- PRODUCT DETAIL PAGE -------------------- */}
        {currentPage === 'product' && (() => {
          const product = productsList.find((p) => p.id === currentProductId);
          if (!product) {
            if (isLoadingDb) {
              return (
                <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-12 py-12" role="status" aria-label="Loading product">
                  <div className="grid lg:grid-cols-12 gap-10">
                    <div className="lg:col-span-7 aspect-[3/4] max-h-[70vh] rounded-2xl bg-[#ECE4D8] animate-pulse" />
                    <div className="lg:col-span-5 space-y-4">
                      <div className="h-4 w-40 rounded bg-[#ECE4D8] animate-pulse" />
                      <div className="h-12 w-3/4 rounded bg-[#ECE4D8] animate-pulse" />
                      <div className="h-8 w-32 rounded bg-[#ECE4D8] animate-pulse" />
                      <div className="h-24 rounded bg-[#ECE4D8] animate-pulse" />
                    </div>
                  </div>
                </section>
              );
            }
            return (
              <section className="max-w-[1400px] mx-auto px-6 lg:px-12 py-20 text-center">
                <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gold/10 border border-gold/40 flex items-center justify-center text-gold">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h1 className="font-serif text-3xl sm:text-4xl text-charcoal font-normal mb-2">This piece is no longer available</h1>
                <p className="text-sm text-charcoal/60 mb-6">It may have been removed from the collection, or the link is incorrect.</p>
                <button
                  onClick={() => navigateTo('sarees')}
                  className="px-7 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs uppercase tracking-[0.2em] border border-gold/50 cursor-pointer"
                >
                  Browse Sarees
                </button>
              </section>
            );
          }
          const related = productsList
            .filter((p) => p.id !== product.id && p.category === product.category)
            .sort((a, b) => Number(b.inStock) - Number(a.inStock))
            .slice(0, 4);
          return (
            <ProductPage
              key={product.id}
              product={product}
              selectedShadeIndex={selectedShades[product.id] || 0}
              onSelectShade={(sIdx) => setSelectedShades((prev) => ({ ...prev, [product.id]: sIdx }))}
              isFavorite={!!favorites[product.id]}
              onToggleFavorite={(e) => toggleFavorite(product.id, e)}
              onAddToCart={() => addToCart(product, selectedShades[product.id] || 0)}
              onNotify={() => triggerToast(`Waitlist confirmed! We will notify you when ${product.name} is back in stock.`)}
              onNavigate={navigateTo}
              related={related}
              renderRelatedCard={(p) => (
                <ProductCard
                  product={p}
                  selectedShadeIndex={selectedShades[p.id] || 0}
                  onSelectShade={(sIdx) => setSelectedShades((prev) => ({ ...prev, [p.id]: sIdx }))}
                  isFavorite={!!favorites[p.id]}
                  onToggleFavorite={(e) => toggleFavorite(p.id, e)}
                  onQuickView={() => openProduct(p)}
                  onAddToCart={() => addToCart(p, selectedShades[p.id] || 0)}
                />
              )}
            />
          );
        })()}
        {/* BEGIN: TraceabilityBanner (Shown across pages for authenticity) */}
        <section className="bg-burgundy text-[#F4EDE2] py-16 sm:py-20 border-y border-burgundy-900 mt-12" data-purpose="loom-traceability" id="weavers">
          <div className="max-w-[1200px] mx-auto px-6 lg:px-12 text-center">
            <div className="inline-flex flex-col sm:flex-row items-center gap-2.5 sm:gap-5 justify-center text-center text-[10px] tracking-[0.3em] uppercase text-gold mb-8 border-b border-gold/20 pb-4 flex-wrap sm:[&>span+span]:border-l sm:[&>span+span]:border-gold/30 sm:[&>span+span]:pl-5">
              <span>100% Genuine Products</span>
              <span>Handpicked From Across India</span>
              <span>Easy 7-Day Returns &amp; Exchange</span>
            </div>
            <blockquote className="font-serif text-3xl sm:text-4xl md:text-5xl font-light italic leading-snug max-w-4xl mx-auto mb-6 text-[#FAF4EA]">
              “A true Banarasi is not created by machines in hours, but through conversations between <span className="gold-luminous-text font-normal not-italic">fingers and silk</span> over weeks.”
            </blockquote>
            <p className="text-[11px] tracking-[0.28em] uppercase font-sans text-gold-light mb-12 sm:mb-14">
              Handcrafted in Varanasi, India
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-gold/20 max-w-4xl mx-auto text-left">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-burgundy-900/60 border border-gold/40 flex items-center justify-center flex-shrink-0 text-gold text-xs font-serif shadow-inner">
                  01
                </div>
                <div>
                  <h4 className="text-sm font-serif font-normal tracking-wide text-[#FAF4EA] mb-1">
                    Direct Artisan Craftsmanship
                  </h4>
                  <p className="text-xs text-[#E8D9C8]/75 leading-relaxed font-light">
                    Each saree is sourced from experienced weavers and artisans across India and checked before it ships.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-burgundy-900/60 border border-gold/40 flex items-center justify-center flex-shrink-0 text-gold text-xs font-serif shadow-inner">
                  02
                </div>
                <div>
                  <h4 className="text-sm font-serif font-normal tracking-wide text-[#FAF4EA] mb-1">
                    Free Fall, Pico &amp; Underskirt Option
                  </h4>
                  <p className="text-xs text-[#E8D9C8]/75 leading-relaxed font-light">
                    Complimentary fall &amp; pico edge stitching ready-to-wear, plus color-matched cotton underskirt options at checkout.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-burgundy-900/60 border border-gold/40 flex items-center justify-center flex-shrink-0 text-gold text-xs font-serif shadow-inner">
                  03
                </div>
                <div>
                  <h4 className="text-sm font-serif font-normal tracking-wide text-[#FAF4EA] mb-1">
                    Luxury Gift Box &amp; Note
                  </h4>
                  <p className="text-xs text-[#E8D9C8]/75 leading-relaxed font-light">
                    Every saree arrives in protective muslin wrap with a personalized gift note and luxury gift box.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
        {/* END: TraceabilityBanner */}
      </div>

      {/* BEGIN: SiteFooter */}
      <footer className="bg-oatmeal text-charcoal pt-12 sm:pt-16 pb-10 sm:pb-12 border-t border-gold/30" data-purpose="site-footer">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-14 border-b border-gold/20">
            {/* Col 1 & 2: Brand Manifesto & Newsletter */}
            <div className="lg:col-span-2 pr-0 lg:pr-8">
              <div className="flex items-center gap-2 mb-4">
                <span className="font-serif text-3xl tracking-[0.42em] uppercase text-black font-medium">
                  EKAM
                </span>
              </div>
              <p className="text-xs text-charcoal/70 leading-relaxed max-w-sm mb-6">
                Preserving India's artisanal handloom heritage. Curating handcrafted pure silk sarees, ready-made and unstitched blouses across traditional Banarasi, Katan, and Organza crafts.
              </p>
              <form 
                className="flex max-w-sm gap-2" 
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newsletterEmail) {
                    triggerToast('Thank you for subscribing to EKAM updates');
                    setNewsletterEmail('');
                  }
                }}
              >
                <input 
                  className="w-full min-w-0 text-xs bg-white/70 border border-gold/40 rounded-full px-4 py-2.5 focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold placeholder:text-charcoal/40" 
                  placeholder="Your email for updates" 
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                />
                <button 
                  className="px-5 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs uppercase tracking-wider font-medium flex-shrink-0 transition-all border border-gold/50 shadow-2xs hover:shadow-[0_2px_12px_rgba(197,155,75,0.3)] cursor-pointer" 
                  type="submit"
                >
                  Join
                </button>
              </form>
            </div>

            {/* Col 3: Collection */}
            <div>
              <h5 className="text-xs tracking-[0.16em] uppercase font-semibold text-charcoal mb-4 flex items-center gap-1.5">
                <span>Shop By Category</span>
              </h5>
              <ul className="space-y-2.5 text-xs text-charcoal/70">
                <li><button onClick={() => navigateTo('new-arrivals')} className="hover:text-burgundy transition-colors text-left cursor-pointer">New Arrivals</button></li>
                <li><button onClick={() => navigateTo('collections')} className="hover:text-burgundy transition-colors text-left cursor-pointer">Shop by Collection</button></li>
                <li><button onClick={() => navigateTo('ekaah')} className="hover:text-burgundy transition-colors text-left cursor-pointer">Ekaah &ndash; Uniquely You</button></li>
                <li><button onClick={() => navigateTo('sarees')} className="hover:text-burgundy transition-colors text-left cursor-pointer">All Sarees</button></li>
                <li><button onClick={() => { navigateTo('blouses'); setBlouseTypeFilter('ready-made'); }} className="hover:text-burgundy transition-colors text-left cursor-pointer">Blouses (Ready-Made)</button></li>
                <li><button onClick={() => { navigateTo('blouses'); setBlouseTypeFilter('unstitched'); }} className="hover:text-burgundy transition-colors text-left cursor-pointer">Blouses (Cloth Piece)</button></li>
                <li><button onClick={() => { navigateTo('home'); setTimeout(() => document.getElementById('bestsellers')?.scrollIntoView({ behavior: 'smooth' }), 50); }} className="hover:text-burgundy transition-colors text-left cursor-pointer">Best Sellers</button></li>
              </ul>
            </div>

            {/* Col 4: Provenance */}
            <div>
              <h5 className="text-xs tracking-[0.16em] uppercase font-semibold text-charcoal mb-4 flex items-center gap-1.5">
                <span>About Our Craft</span>
              </h5>
              <ul className="space-y-2.5 text-xs text-charcoal/70">
                <li><span className="hover:text-burgundy transition-colors cursor-pointer" onClick={() => triggerToast('Every saree is handcrafted by traditional artisans in Varanasi')}>Handcrafted in Varanasi</span></li>
                <li><span className="hover:text-burgundy transition-colors cursor-pointer" onClick={() => triggerToast('Every piece is checked by our team before it ships')}>100% Genuine Products</span></li>
                <li><span className="hover:text-burgundy transition-colors cursor-pointer" onClick={() => triggerToast('Sarees and blouses from weavers and artisans across India')}>Handpicked From Across India</span></li>
                <li><span className="hover:text-burgundy transition-colors cursor-pointer" onClick={() => triggerToast('Direct ethical support to artisan families in Varanasi')}>Fair Artisan Support</span></li>
              </ul>
            </div>

            {/* Col 5: Client Concierge */}
            <div>
              <h5 className="text-xs tracking-[0.16em] uppercase font-semibold text-charcoal mb-4 flex items-center gap-1.5">
                <span>Concierge &amp; Services</span>
              </h5>
              <ul className="space-y-2.5 text-xs text-charcoal/70">
                <li><button onClick={() => setIsCartOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Fall &amp; Pico Customization</button></li>
                <li><button onClick={() => setIsCartOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Matching Underskirt Option</button></li>
                <li><button onClick={() => setIsCartOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Gift Wrap &amp; Note at Checkout</button></li>
                <li><button onClick={() => setIsSalonModalOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Fabric &amp; Care Guidance</button></li>
                <li><button onClick={() => setIsSalonModalOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Private Styling Salon</button></li>
                <li><button onClick={() => navigateTo('admin')} className="text-gold-dark hover:text-burgundy font-medium transition-colors text-left cursor-pointer flex items-center gap-1.5"><Lock className="w-3 h-3 text-gold" /><span>Admin Atelier Portal</span></button></li>
              </ul>
            </div>
          </div>

          {/* Copyright & Bottom Bar */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-charcoal/50 gap-4">
            <p>© 2026 EKAM Handloom Heritage Pvt. Ltd. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center">
              <span className="hover:underline cursor-pointer" onClick={() => triggerToast('Protected by Handloom Heritage Craft Privacy Protocol')}>Privacy Policy</span>
              <button type="button" className="hover:underline cursor-pointer" onClick={() => navigateTo('returns')}>Returns &amp; Exchange</button>
              <button type="button" className="hover:underline cursor-pointer" onClick={() => navigateTo('checkout')}>Shipping: free above {'\u20B9'}1,999</button>
            </div>
          </div>
        </div>
      </footer>
      {/* END: SiteFooter */}

      {/* TROUSSEAU SLIDE-OVER DRAWER */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setIsCartOpen(false)}
          />
          <div className="relative w-full max-w-md bg-[#FAF7F2] h-[100dvh] shadow-2xl border-l border-gold/40 flex flex-col z-10 animate-slide-left">
            {/* Drawer Header with Gold Accent */}
            <div className="p-4 sm:p-6 border-b border-gold/30 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-[9px] uppercase tracking-[0.3em] text-gold-dark font-sans font-semibold">
                    YOUR SELECTION
                  </span>
                </div>
                <h3 className="font-serif text-2xl text-charcoal font-normal">Shopping Bag ({cartCount})</h3>
              </div>
              <button 
                onClick={() => setIsCartOpen(false)}
                className="w-10 h-10 sm:w-8 sm:h-8 rounded-full bg-white/70 hover:bg-white flex items-center justify-center text-charcoal transition-colors border border-gold/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Items */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6">
              {cart.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-16 h-16 rounded-full bg-gold/10 border border-gold/30 flex items-center justify-center mx-auto mb-4">
                    <ShoppingBag className="w-7 h-7 text-gold-dark" />
                  </div>
                  <p className="font-serif text-xl text-charcoal mb-1">Your bag is empty</p>
                  <p className="text-xs text-charcoal/60 mb-6">Discover authentic handcrafted Banarasi sarees and blouses.</p>
                  <button
                    onClick={() => {
                      setIsCartOpen(false);
                      navigateTo('sarees');
                    }}
                    className="px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-[11px] tracking-[0.2em] uppercase border border-gold/40 shadow-xs cursor-pointer"
                  >
                    Shop Sarees
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {cart.map((item, idx) => (
                      <div key={`${item.product.id}-${item.selectedShade}`} className="flex gap-3 sm:gap-4 p-3 bg-white/70 rounded-xl border border-gold/30 shadow-2xs">
                        {item.product.imageThumb ? (
                          <img
                            src={item.product.imageThumb}
                            alt={item.product.alt || item.product.name}
                            loading="lazy"
                            className="w-20 h-24 object-cover object-top rounded-lg flex-shrink-0 border border-gold/20"
                          />
                        ) : (
                          <div className="w-20 h-24 rounded-lg flex-shrink-0 border border-gold/20 bg-[#ECE4D8] flex items-center justify-center">
                            <Sparkles className="w-4 h-4 text-gold" aria-hidden />
                          </div>
                        )}
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-start gap-2">
                              <h4 className="font-serif text-lg text-charcoal font-normal leading-tight">{item.product.name}</h4>
                              <span className="font-serif text-sm font-medium text-charcoal">₹{(item.product.price * item.quantity).toLocaleString('en-IN')}</span>
                            </div>
                            <p className="text-[10px] text-charcoal/60 mt-0.5">{item.product.weaveType}</p>
                            {item.selectedShade && (
                              <div className="flex items-center gap-1.5 mt-1.5">
                                <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: item.selectedShade }} />
                                <span className="text-[9px] uppercase tracking-wider text-charcoal/70">
                                  {item.product.shadeLabels[item.product.shades.indexOf(item.selectedShade)] || 'Selected colour'}
                                </span>
                              </div>
                            )}
                          </div>
                          
                          <div className="flex items-center justify-between pt-2">
                            <div className="flex items-center border border-gold/30 rounded-full bg-white text-xs">
                              <button 
                                onClick={() => updateQuantity(idx, -1)}
                                className="px-3.5 py-2 sm:px-2.5 sm:py-0.5 hover:text-burgundy cursor-pointer"
                              >
                                -
                              </button>
                              <span className="px-2 text-[11px] font-medium">{item.quantity}</span>
                              <button 
                                onClick={() => updateQuantity(idx, 1)}
                                className="px-3.5 py-2 sm:px-2.5 sm:py-0.5 hover:text-burgundy cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                            <button 
                              onClick={() => setCart(prev => prev.filter((_, i) => i !== idx))}
                              className="text-[10px] text-charcoal/50 hover:text-burgundy underline uppercase tracking-wider cursor-pointer py-2 pl-2"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Finishing & Gift Options */}
                  <div className="border-t border-gold/30 pt-5 space-y-3.5">
                    <span className="text-[10px] uppercase tracking-[0.24em] text-gold-dark font-sans font-semibold block">
                      SERVICES &amp; GIFT OPTIONS
                    </span>

                    <label className="flex items-start gap-3 p-3 bg-white/70 rounded-xl border border-gold/30 cursor-pointer hover:border-gold transition-colors">
                      <input 
                        type="checkbox"
                        checked={includeFallPico}
                        onChange={(e) => setIncludeFallPico(e.target.checked)}
                        className="mt-0.5 rounded text-burgundy focus:ring-gold"
                      />
                      <div className="text-xs">
                        <div className="flex justify-between font-medium text-charcoal">
                          <span>Complimentary Fall &amp; Pico</span>
                          <span className="text-gold-dark font-semibold">Free</span>
                        </div>
                        <p className="text-[10px] text-charcoal/60 mt-0.5 leading-snug">
                          Hand-stitched cotton fall and delicate rolled-edge pico finishing.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 bg-white/70 rounded-xl border border-gold/30 cursor-pointer hover:border-gold transition-colors">
                      <input 
                        type="checkbox"
                        checked={includeUnderskirt}
                        onChange={(e) => setIncludeUnderskirt(e.target.checked)}
                        className="mt-0.5 rounded text-burgundy focus:ring-gold"
                      />
                      <div className="text-xs">
                        <div className="flex justify-between font-medium text-charcoal">
                          <span>Matching Pure Cotton Underskirt</span>
                          <span className="text-charcoal font-medium">+₹650</span>
                        </div>
                        <p className="text-[10px] text-charcoal/60 mt-0.5 leading-snug">
                          Color-dyed 100% fine mulmul petticoat with drawstrings tailored to shade.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 bg-white/70 rounded-xl border border-gold/30 cursor-pointer hover:border-gold transition-colors">
                      <input 
                        type="checkbox"
                        checked={includeGiftBox}
                        onChange={(e) => setIncludeGiftBox(e.target.checked)}
                        className="mt-0.5 rounded text-burgundy focus:ring-gold"
                      />
                      <div className="text-xs">
                        <div className="flex justify-between font-medium text-charcoal">
                          <span>Luxury Muslin Pouch &amp; Gift Box</span>
                          <span className="text-charcoal font-medium">+₹250</span>
                        </div>
                        <p className="text-[10px] text-charcoal/60 mt-0.5 leading-snug">
                          Pure cotton breathable muslin storage pouch &amp; luxury presentation gift box.
                        </p>
                      </div>
                    </label>

                    {includeGiftBox && (
                      <div className="pt-1">
                        <input
                          type="text"
                          value={giftNote}
                          onChange={(e) => setGiftNote(e.target.value)}
                          placeholder="Personalized message note for recipient..."
                          className="w-full text-xs bg-white border border-gold/40 rounded-xl px-3 py-2 text-charcoal placeholder:text-charcoal/40 focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold"
                        />
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Drawer Footer / Checkout */}
            {cart.length > 0 && (
              <div className="p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-gold/30 bg-white/90 space-y-3">
                <div className="space-y-1.5 text-xs text-charcoal/70">
                  <div className="flex justify-between">
                    <span>Saree Subtotal</span>
                    <span>₹{cartSubtotal.toLocaleString('en-IN')}</span>
                  </div>
                  {addOnsTotal > 0 && (
                    <div className="flex justify-between">
                      <span>Services</span>
                      <span>₹{addOnsTotal.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    {finalTotal >= FREE_SHIPPING_MIN ? (
                      <span className="text-gold-dark font-medium uppercase text-[10px] tracking-wider">Free</span>
                    ) : (
                      <span className="text-[11px]">{'\u20B9'}99 to {'\u20B9'}149, at checkout</span>
                    )}
                  </div>
                  {finalTotal < FREE_SHIPPING_MIN && (
                    <p className="text-[10px] text-gold-dark">Add {'\u20B9'}{(FREE_SHIPPING_MIN - finalTotal).toLocaleString('en-IN')} more for free shipping.</p>
                  )}
                  <div className="flex justify-between text-base font-serif text-charcoal font-medium pt-2 border-t border-gold/30 items-baseline">
                    <span>Total{finalTotal < FREE_SHIPPING_MIN && <span className="ml-1 font-sans text-[10px] text-charcoal/50">+ shipping</span>}</span>
                    <span className="gold-metallic-text font-serif text-lg font-semibold">₹{finalTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    navigateTo('checkout');
                  }}
                  className="w-full py-4 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.24em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.45)] border border-gold/50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-3.5 h-3.5 text-gold-light" />
                </button>
                <p className="text-[10px] text-center text-charcoal/50">
                  Easy returns and exchanges within 7 days. <a href="#returns" onClick={() => setIsCartOpen(false)} className="underline underline-offset-2">Policy</a>
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRIVATE SALON MODAL */}
      {isSalonModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-lg w-full border border-gold/40 shadow-[0_20px_50px_rgba(197,155,75,0.25)] p-6 sm:p-8 relative max-h-[92dvh] overflow-y-auto overscroll-contain">
            <button 
              onClick={() => setIsSalonModalOpen(false)}
              className="absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 sm:w-8 sm:h-8 rounded-full bg-white/80 border border-gold/20 flex items-center justify-center text-charcoal hover:text-burgundy transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-[9px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold block">
                PERSONAL STYLING
              </span>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl pr-10 text-charcoal font-normal mb-3">
              Book a Free Consultation
            </h3>
            <p className="text-xs text-charcoal/70 leading-relaxed font-light mb-6">
              Connect with our styling advisors for bridal saree recommendations, drape guidance, and color matching.
            </p>

            <form 
              onSubmit={(e) => {
                e.preventDefault();
                triggerToast('Appointment requested. Our team will contact you shortly.');
                setIsSalonModalOpen(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Your Name</label>
                <input 
                  type="text" 
                  required 
                  placeholder="e.g. Priya Sharma"
                  className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Phone / WhatsApp</label>
                <input 
                  type="tel" 
                  required 
                  placeholder="+91 98200 00000"
                  className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Consultation Type</label>
                <select className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none">
                  <option>Virtual Video Consultation (WhatsApp / Zoom)</option>
                  <option>Bridal Saree Selection (3+ Sarees)</option>
                  <option>Fabric &amp; Care Guidance</option>
                </select>
              </div>

              <button 
                type="submit"
                className="w-full py-3.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.45)] border border-gold/50 mt-4 cursor-pointer"
              >
                Confirm Appointment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* WRITE A REVIEW MODAL */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-lg w-full border border-gold/40 shadow-[0_20px_50px_rgba(197,155,75,0.25)] p-6 sm:p-8 relative max-h-[92dvh] overflow-y-auto overscroll-contain">
            <button 
              onClick={() => setIsReviewModalOpen(false)}
              className="absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 sm:w-8 sm:h-8 rounded-full bg-white/80 border border-gold/20 flex items-center justify-center text-charcoal hover:text-burgundy transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-[9px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold block">
                CUSTOMER REVIEWS
              </span>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl pr-10 text-charcoal font-normal mb-2">
              Share Your Review
            </h3>
            <p className="text-xs text-charcoal/70 leading-relaxed font-light mb-6">
              Tell future customers about the fabric quality, comfort, color, and compliments you received.
            </p>

            <form onSubmit={handleReviewSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Your Name</label>
                  <input 
                    type="text" 
                    required 
                    value={newReviewForm.name}
                    onChange={(e) => setNewReviewForm({ ...newReviewForm, name: e.target.value })}
                    placeholder="e.g. Priya Sharma"
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">City, Country</label>
                  <input 
                    type="text" 
                    required 
                    value={newReviewForm.location}
                    onChange={(e) => setNewReviewForm({ ...newReviewForm, location: e.target.value })}
                    placeholder="e.g. New Delhi, India"
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Saree or Product Name</label>
                  <select
                    value={newReviewForm.productId}
                    onChange={(e) => setNewReviewForm({ ...newReviewForm, productId: e.target.value })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none"
                  >
                    <option value="">Not listed / other</option>
                    {productsList.map((p: Product) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Category</label>
                  <select 
                    value={newReviewForm.category}
                    onChange={(e) => setNewReviewForm({ ...newReviewForm, category: e.target.value as ReviewCategory })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none"
                  >
                    <option value="bridal">Bridal Sarees</option>
                    <option value="connoisseur">Silk Lovers &amp; Collectors</option>
                    <option value="international">International Orders</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Rating</label>
                <div className="flex items-center gap-2 bg-white border border-gold/40 rounded-xl px-4 py-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setNewReviewForm({ ...newReviewForm, rating: star })}
                        className="cursor-pointer p-0.5"
                      >
                        <Star 
                          className={`w-4 h-4 ${
                            star <= newReviewForm.rating 
                              ? 'fill-gold text-gold' 
                              : 'text-charcoal/20'
                          }`} 
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-charcoal/60 ml-2">
                    {newReviewForm.rating === 5 ? 'Exceptional (5/5)' : `${newReviewForm.rating} / 5 Stars`}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Your Review &amp; Experience</label>
                <textarea
                  required
                  rows={4}
                  minLength={10}
                  maxLength={2000}
                  value={newReviewForm.quote}
                  onChange={(e) => setNewReviewForm({ ...newReviewForm, quote: e.target.value })}
                  placeholder="Describe the fabric feel, drape, quality, compliments received, or packaging..."
                  className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none resize-none"
                />
              </div>

              {reviewFormError && (
                <p role="alert" className="flex items-center gap-2 p-3 rounded-xl bg-burgundy/5 border border-burgundy/20 text-burgundy text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {reviewFormError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmittingReview}
                className="w-full py-3.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.45)] border border-gold/50 mt-4 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                {isSubmittingReview ? 'Submitting…' : 'Submit Review'}
              </button>
              <p className="text-[10px] text-center text-charcoal/50">Reviews are published after a quick check by our team.</p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
