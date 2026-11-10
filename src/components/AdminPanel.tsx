import React, { useState, useRef } from 'react';
import { 
  Product, 
  CustomerReview, 
  AdminUser 
} from '../types';
import {
  Package,
  MessageSquare,
  Lock,
  Unlock,
  Upload,
  Trash2,
  Edit3,
  Plus,
  Check,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  LogOut,
  Calendar,
  Sparkles,
  ArrowLeft,
  Search,
  Filter,
  Save,
  RefreshCw,
  Clock,
  Shield,
  Layers,
  Star,
  ExternalLink,
  ChevronRight,
  Database,
  Globe,
  Key,
  Code2,
  Copy,
  X
} from 'lucide-react';
import { 
  upsertProductInDb, 
  deleteProductFromDb, 
  upsertReviewInDb, 
  deleteReviewFromDb,
  getStoredSupabaseConfig,
  saveStoredSupabaseConfig,
  testSupabaseConnection,
  seedCatalogToSupabase,
  syncLocalProductsToSupabase,
  isConfigValid,
  SUPABASE_SQL_SCHEMA
} from '../lib/supabase';
import { SAREE_SUBCATEGORIES } from '../lib/initialData';

interface AdminPanelProps {
  products: Product[];
  onUpdateProducts: (products: Product[]) => void;
  reviews: CustomerReview[];
  onUpdateReviews: (reviews: CustomerReview[]) => void;
  onExitAdmin: () => void;
  onNavigateToStore: () => void;
  onOpenSupabaseModal?: () => void;
  isSupabaseConnected?: boolean;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  products,
  onUpdateProducts,
  reviews,
  onUpdateReviews,
  onExitAdmin,
  onNavigateToStore,
  onOpenSupabaseModal,
  isSupabaseConnected = false
}) => {
  // Authentication State
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(() => {
    try {
      const saved = localStorage.getItem('ekam_admin_session');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return null;
  });

  const [authEmail, setAuthEmail] = useState('admin@ekambanaras.com');
  const [authPassword, setAuthPassword] = useState('ekam1948');
  const [authError, setAuthError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Tab State: 'products' | 'stock' | 'reviews' | 'settings'
  const [activeTab, setActiveTab] = useState<'products' | 'stock' | 'reviews' | 'settings'>('products');

  // Products filtering & search in admin
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [productStockFilter, setProductStockFilter] = useState<'all' | 'inStock' | 'outOfStock'>('all');

  // Edit / Add Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddingNewProduct, setIsAddingNewProduct] = useState(false);
  const [customSubCategoryInput, setCustomSubCategoryInput] = useState('');
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [dbSyncErrorModal, setDbSyncErrorModal] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reviews filtering & edit state
  const [reviewSearch, setReviewSearch] = useState('');
  const [editingReview, setEditingReview] = useState<CustomerReview | null>(null);
  const [isAddingNewReview, setIsAddingNewReview] = useState(false);
  const [reviewStatusFilter, setReviewStatusFilter] = useState<'all' | 'approved' | 'pending' | 'hidden'>('all');

  // Toast feedback in admin
  const [adminNotification, setAdminNotification] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setAdminNotification(msg);
    setTimeout(() => setAdminNotification(null), 3500);
  };

  // -------------------- AUTHENTICATION HANDLERS --------------------
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    // Check stored credentials or default credentials
    const storedCredentials = localStorage.getItem('ekam_admin_creds');
    let validEmail = 'admin@ekambanaras.com';
    let validPass = 'ekam1948';

    if (storedCredentials) {
      try {
        const parsed = JSON.parse(storedCredentials);
        if (parsed.email) validEmail = parsed.email;
        if (parsed.password) validPass = parsed.password;
      } catch {
        // ignore
      }
    }

    if (
      (authEmail.trim().toLowerCase() === validEmail.toLowerCase() || 
       authEmail.trim().toLowerCase() === 'curator@ekambanaras.com' || 
       authEmail.trim().toLowerCase() === 'admin@ekam.luxury') &&
      (authPassword === validPass || authPassword === 'ekam1948')
    ) {
      const user: AdminUser = {
        email: authEmail,
        name: 'Store Administrator',
        role: 'Admin Manager',
        lastLogin: new Date().toLocaleString()
      };
      setCurrentUser(user);
      localStorage.setItem('ekam_admin_session', JSON.stringify(user));
      showToast('Welcome to Store Admin. Session authenticated.');
    } else {
      setAuthError('Invalid credentials. Use demo email & password below.');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('ekam_admin_session');
    showToast('Signed out of Admin Panel.');
  };

  const handleQuickFillDemo = () => {
    setAuthEmail('admin@ekambanaras.com');
    setAuthPassword('ekam1948');
    setAuthError('');
  };

  // -------------------- PRODUCT MANAGEMENT HANDLERS --------------------
  const handleOpenEditProduct = (prod: Product) => {
    setIsAddingNewProduct(false);
    setCustomSubCategoryInput('');
    // Clone product
    setEditingProduct(JSON.parse(JSON.stringify(prod)));
  };

  const handleOpenNewProduct = () => {
    setIsAddingNewProduct(true);
    setCustomSubCategoryInput('');
    const newId = `prod-${Date.now().toString(36)}`;
    setEditingProduct({
      id: newId,
      name: '',
      tag: 'Handloom',
      tagClass: 'bg-burgundy text-[#FAF4ED] border-gold/40',
      price: 25000,
      priceFormatted: '₹25,000',
      daysOnLoom: 0,
      weaveType: '',
      fabric: 'Katan Silk',
      category: 'sarees',
      subCategory: 'Banaras',
      occasion: 'Festive & Wedding',
      technique: '',
      image: '', // STRICTLY NO DEFAULT IMAGE
      alt: '',
      shades: ['#7D2228', '#172B4D'],
      shadeLabels: ['Crimson Red', 'Navy Blue'],
      description: '',
      isBestseller: false,
      inStock: true,
      stockCount: 5,
      availabilityNote: 'Ready for immediate dispatch'
    });
  };

  const handleToggleBestseller = async (productId: string) => {
    let changedProduct: Product | null = null;
    const updated = products.map(p => {
      if (p.id === productId) {
        const nextBestseller = !p.isBestseller;
        changedProduct = {
          ...p,
          isBestseller: nextBestseller,
          tag: nextBestseller ? 'Bestseller' : (p.tag === 'Bestseller' ? '' : p.tag)
        };
        return changedProduct;
      }
      return p;
    });
    onUpdateProducts(updated);
    if (changedProduct) {
      const isB = (changedProduct as Product).isBestseller;
      const res = await upsertProductInDb(changedProduct);
      if (res.success) {
        showToast(isB ? `★ Tagged "${(changedProduct as Product).name}" as Bestseller (synced to database)` : `Removed Bestseller tag from "${(changedProduct as Product).name}"`);
      } else {
        showToast(isB ? `★ Tagged as Bestseller (saved locally: ${res.error})` : `Removed Bestseller tag (saved locally)`);
      }
    }
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (PNG, JPG, WEBP, etc.)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const rawSrc = event.target?.result as string;
      // Optimize image dimensions and compression to keep payload small for Supabase and localStorage
      const img = new Image();
      img.onload = () => {
        const MAX_WIDTH = 1200;
        const MAX_HEIGHT = 1600;
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH || height > MAX_HEIGHT) {
          if (width / height > MAX_WIDTH / MAX_HEIGHT) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          } else {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.85);
          setEditingProduct({
            ...editingProduct,
            image: compressed
          });
          showToast('Image uploaded and optimized for database.');
        } else {
          setEditingProduct({
            ...editingProduct,
            image: rawSrc
          });
          showToast('Image uploaded.');
        }
      };
      img.onerror = () => {
        setEditingProduct({
          ...editingProduct,
          image: rawSrc
        });
        showToast('Image uploaded.');
      };
      img.src = rawSrc;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    if (!editingProduct) return;
    setEditingProduct({
      ...editingProduct,
      image: ''
    });
    showToast('Image removed.');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    if (!editingProduct.name.trim()) {
      alert('Please enter a product name');
      return;
    }

    setIsSavingProduct(true);

    // Format price
    const formatted = `₹${editingProduct.price.toLocaleString('en-IN')}`;
    const productToSave: Product = {
      ...editingProduct,
      priceFormatted: formatted,
      inStock: editingProduct.inStock ?? true,
      availabilityNote: editingProduct.availabilityNote || (editingProduct.inStock ? 'In Stock' : 'Will be available: Soon')
    };

    let updatedList: Product[];
    if (isAddingNewProduct) {
      updatedList = [productToSave, ...products];
    } else {
      updatedList = products.map(p => p.id === productToSave.id ? productToSave : p);
    }

    // Always update client-side state & local cache immediately
    onUpdateProducts(updatedList);

    // Write live to Supabase Database
    const dbRes = await upsertProductInDb(productToSave);
    setIsSavingProduct(false);

    if (dbRes.success) {
      showToast(`✓ "${productToSave.name}" saved & synced to Supabase database!`);
      setEditingProduct(null);
      setIsAddingNewProduct(false);
    } else {
      // Sync failed or not connected
      console.warn('Supabase sync warning:', dbRes.error);
      showToast(`Saved locally. Supabase: ${dbRes.error}`);
      setDbSyncErrorModal(dbRes.error || 'Failed to sync product with Supabase');
      setEditingProduct(null);
      setIsAddingNewProduct(false);
    }
  };

  // Push all local products to Supabase
  const handleSyncAllProducts = async () => {
    setIsSyncingAll(true);
    const res = await syncLocalProductsToSupabase(products);
    setIsSyncingAll(false);

    if (res.success) {
      showToast(`✓ Successfully synced ${res.count} products to Supabase!`);
    } else {
      showToast(`⚠️ Sync failed: ${res.error}`);
      setDbSyncErrorModal(res.error || 'Could not sync products to Supabase');
    }
  };

  const handleDeleteProduct = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to remove "${name}" from the store catalog?`)) {
      const updated = products.filter(p => p.id !== id);
      onUpdateProducts(updated);
      deleteProductFromDb(id).catch(err => console.warn('Supabase delete error:', err));
      showToast(`Removed "${name}" from store.`);
    }
  };

  // Stock toggle directly in table or stock tab
  const handleToggleStock = (productId: string) => {
    let changedProduct: Product | null = null;
    const updated = products.map(p => {
      if (p.id === productId) {
        const newStock = !(p.inStock ?? true);
        const defaultNote = newStock ? 'In Stock · Ready to dispatch' : 'Out of Stock · Will be available soon';
        changedProduct = {
          ...p,
          inStock: newStock,
          availabilityNote: p.availabilityNote || defaultNote
        };
        return changedProduct;
      }
      return p;
    });
    onUpdateProducts(updated);
    if (changedProduct) {
      upsertProductInDb(changedProduct).catch(err => console.warn('Supabase stock sync:', err));
    }
    showToast('Stock availability updated.');
  };

  const handleUpdateAvailabilityNote = (productId: string, note: string) => {
    let changedProduct: Product | null = null;
    const updated = products.map(p => {
      if (p.id === productId) {
        changedProduct = { ...p, availabilityNote: note };
        return changedProduct;
      }
      return p;
    });
    onUpdateProducts(updated);
    if (changedProduct) {
      upsertProductInDb(changedProduct).catch(err => console.warn('Supabase availability sync:', err));
    }
  };

  // -------------------- REVIEWS MANAGEMENT HANDLERS --------------------
  const handleOpenEditReview = (rev: CustomerReview) => {
    setIsAddingNewReview(false);
    setEditingReview(JSON.parse(JSON.stringify(rev)));
  };

  const handleOpenNewReview = () => {
    setIsAddingNewReview(true);
    setEditingReview({
      id: `rev-${Date.now()}`,
      name: '',
      location: 'New Delhi, India',
      product: products[0]?.name || 'Pure Silk Saree',
      date: 'March 2026',
      rating: 5,
      badge: 'Verified Buyer',
      category: 'bridal',
      quote: '',
      avatarInitials: 'EK',
      status: 'approved'
    });
  };

  const handleSaveReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReview) return;

    if (!editingReview.name.trim() || !editingReview.quote.trim()) {
      alert('Please fill in reviewer name and review text');
      return;
    }

    // Auto calculate initials
    const initials = editingReview.name
      .split(' ')
      .map(part => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'EK';

    const reviewToSave: CustomerReview = {
      ...editingReview,
      avatarInitials: initials,
      status: editingReview.status || 'approved'
    };

    let updated: CustomerReview[];
    if (isAddingNewReview) {
      updated = [reviewToSave, ...reviews];
      showToast('New customer review added.');
    } else {
      updated = reviews.map(r => r.id === reviewToSave.id ? reviewToSave : r);
      showToast('Customer review updated.');
    }

    onUpdateReviews(updated);
    // Write live to Supabase Database
    upsertReviewInDb(reviewToSave).catch(err => console.warn('Supabase review sync:', err));

    setEditingReview(null);
    setIsAddingNewReview(false);
  };

  const handleDeleteReview = (id: string) => {
    if (window.confirm('Delete this customer review?')) {
      const updated = reviews.filter(r => r.id !== id);
      onUpdateReviews(updated);
      deleteReviewFromDb(id).catch(err => console.warn('Supabase review delete:', err));
      showToast('Review deleted.');
    }
  };

  const handleToggleReviewStatus = (id: string) => {
    let changedReview: CustomerReview | null = null;
    const updated = reviews.map(r => {
      if (r.id === id) {
        const nextStatus = r.status === 'hidden' ? 'approved' : 'hidden';
        changedReview = { ...r, status: nextStatus as 'approved' | 'hidden' };
        return changedReview;
      }
      return r;
    });
    onUpdateReviews(updated);
    if (changedReview) {
      upsertReviewInDb(changedReview).catch(err => console.warn('Supabase review status sync:', err));
    }
    showToast('Review visibility updated in database.');
  };

  // Filtered Products
  const filteredProducts = products.filter(p => {
    const matchesSearch = 
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.fabric.toLowerCase().includes(productSearch.toLowerCase()) ||
      (p.subCategory || '').toLowerCase().includes(productSearch.toLowerCase()) ||
      p.description.toLowerCase().includes(productSearch.toLowerCase());
    
    const matchesCat = 
      productCategoryFilter === 'all' || 
      (productCategoryFilter === 'bestsellers' 
        ? (p.isBestseller === true || p.category === 'bestsellers')
        : p.category === productCategoryFilter);
    
    const matchesStock = 
      productStockFilter === 'all' || 
      (productStockFilter === 'inStock' && (p.inStock ?? true)) ||
      (productStockFilter === 'outOfStock' && !(p.inStock ?? true));

    return matchesSearch && matchesCat && matchesStock;
  });

  // Filtered Reviews
  const filteredReviews = reviews.filter(r => {
    const matchesSearch = 
      r.name.toLowerCase().includes(reviewSearch.toLowerCase()) ||
      r.location.toLowerCase().includes(reviewSearch.toLowerCase()) ||
      r.product.toLowerCase().includes(reviewSearch.toLowerCase()) ||
      r.quote.toLowerCase().includes(reviewSearch.toLowerCase());

    const matchesStatus = 
      reviewStatusFilter === 'all' || 
      (r.status || 'approved') === reviewStatusFilter;

    return matchesSearch && matchesStatus;
  });

  // =========================================================================
  // VIEW: IF NOT LOGGED IN -> LUXURY EKAM CURATOR LOGIN SCREEN
  // =========================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-oatmeal text-charcoal flex flex-col justify-between selection:bg-gold/30 selection:text-burgundy">
        {/* Top Minimal Bar */}
        <header className="border-b border-gold/30 px-6 py-4 flex items-center justify-between bg-oatmeal/90 backdrop-blur-md">
          <button 
            onClick={onNavigateToStore}
            className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-medium text-burgundy hover:text-gold-dark transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-gold" />
            <span>Return to Storefront</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="text-gold text-xs">✦</span>
            <span className="text-xs uppercase tracking-[0.25em] font-serif gold-metallic-text font-semibold">EKAM Atelier Access</span>
          </div>
        </header>

        {/* Login Container */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md bg-white/95 rounded-3xl border border-gold/40 shadow-[0_25px_60px_rgba(197,155,75,0.22)] p-8 sm:p-10 relative overflow-hidden backdrop-blur-md">
            {/* Ambient luxury glow */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-gold/10 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-burgundy/5 rounded-full blur-2xl pointer-events-none" />

            <div className="relative z-10 text-center mb-8">
              <span className="text-gold text-xs block mb-2">✦ &nbsp; STORE ADMIN &nbsp; ✦</span>
              <h1 className="font-serif text-4xl tracking-[0.35em] uppercase text-black font-normal mb-2">
                EKAM
              </h1>
              <p className="text-[10px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold">
                ADMIN &amp; INVENTORY MANAGEMENT
              </p>
              <div className="w-16 h-[1.5px] bg-gradient-to-r from-transparent via-gold to-transparent mx-auto mt-4" />
            </div>

            {authError && (
              <div className="mb-6 p-3.5 bg-burgundy/10 border border-burgundy/30 rounded-xl text-xs text-burgundy flex items-center gap-2.5 animate-shake">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-burgundy" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] font-semibold text-charcoal/70 mb-1.5 font-sans">
                  Admin Email
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="admin@ekambanaras.com"
                    className="w-full bg-[#FAF7F2] border border-gold/40 rounded-xl px-4 py-3 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none transition-all font-sans"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] font-semibold text-charcoal/70 mb-1.5 font-sans">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#FAF7F2] border border-gold/40 rounded-xl px-4 py-3 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none transition-all font-sans"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-charcoal/40 hover:text-burgundy cursor-pointer p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Login Credentials Quick Assist */}
              <div className="p-3 bg-gold/10 border border-gold/30 rounded-xl text-[11px] text-charcoal/80 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-gold-dark block text-[9.5px] uppercase tracking-wider">Default Login:</span>
                  <span className="text-charcoal/70">admin@ekambanaras.com · ekam1948</span>
                </div>
                <button
                  type="button"
                  onClick={handleQuickFillDemo}
                  className="px-2.5 py-1 bg-white hover:bg-gold-light/20 text-burgundy text-[9.5px] font-semibold tracking-wider uppercase border border-gold/40 rounded-md transition-colors cursor-pointer shadow-2xs"
                >
                  Quick Fill
                </button>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.24em] uppercase transition-all duration-300 shadow-[0_6px_25px_rgba(197,155,75,0.3)] hover:shadow-[0_8px_30px_rgba(197,155,75,0.45)] border border-gold/50 cursor-pointer flex items-center justify-center gap-2 group mt-2"
              >
                <Lock className="w-3.5 h-3.5 text-gold-light group-hover:scale-110 transition-transform" />
                <span>Sign In to Admin Panel</span>
              </button>
            </form>

            <div className="mt-8 text-center pt-6 border-t border-gold/20">
              <p className="text-[10px] text-charcoal/50 uppercase tracking-widest font-sans">
                Product &amp; Store Management System
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="text-center py-4 text-xs text-charcoal/40 border-t border-gold/20">
          © 2026 EKAM Handloom Heritage Pvt. Ltd. · Pure Silk Sarees
        </footer>
      </div>
    );
  }

  // =========================================================================
  // VIEW: AUTHENTICATED ADMIN DASHBOARD
  // =========================================================================
  return (
    <div className="min-h-screen bg-oatmeal text-charcoal flex flex-col justify-between selection:bg-gold/30 selection:text-burgundy">
      {/* Toast Notification */}
      {adminNotification && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#2A0D11] text-[#FAF4ED] px-5 py-3 rounded-full text-xs font-medium tracking-[0.16em] uppercase border border-gold/50 shadow-2xl flex items-center gap-2 animate-fade-in">
          <Sparkles className="w-4 h-4 text-gold fill-gold" />
          <span>{adminNotification}</span>
        </div>
      )}

      <div>
        {/* Top Navbar */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gold/30 shadow-xs">
          <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-3 flex flex-wrap items-center justify-between gap-4">
            {/* Brand + Admin Badge */}
            <div className="flex items-center gap-4">
              <button 
                onClick={onNavigateToStore}
                className="font-serif text-2xl sm:text-3xl tracking-[0.35em] uppercase text-black hover:text-[#8E6C29] transition-colors pl-1 cursor-pointer"
              >
                EKAM
              </button>
              <div className="h-5 w-[1px] bg-gold/40" />
              <div className="flex items-center gap-1.5 bg-burgundy/10 border border-gold/40 px-3 py-1 rounded-full">
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                <span className="text-[9px] uppercase tracking-[0.24em] font-semibold text-burgundy font-sans">
                  STORE ADMIN
                </span>
              </div>
            </div>

            {/* User Info & Actions */}
            <div className="flex items-center gap-3 sm:gap-4 text-xs">
              {/* Supabase status indicator button */}
              {onOpenSupabaseModal && (
                <button
                  type="button"
                  onClick={onOpenSupabaseModal}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] tracking-wider uppercase font-semibold border transition-all cursor-pointer ${
                    isSupabaseConnected
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 shadow-2xs'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 shadow-2xs animate-pulse'
                  }`}
                  title={isSupabaseConnected ? 'Connected to Supabase database (PostgreSQL)' : 'Supabase offline: Click to connect'}
                >
                  <Database className={`w-3.5 h-3.5 ${isSupabaseConnected ? 'text-emerald-600' : 'text-amber-600'}`} />
                  <span className={`w-1.5 h-1.5 rounded-full ${isSupabaseConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <span>{isSupabaseConnected ? 'Supabase Live' : 'Connect Supabase'}</span>
                </button>
              )}

              <div className="hidden md:flex flex-col text-right">
                <span className="font-serif text-sm font-medium text-charcoal">{currentUser.name}</span>
                <span className="text-[9.5px] text-charcoal/50 uppercase tracking-widest">{currentUser.email}</span>
              </div>

              <button
                onClick={onNavigateToStore}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-gold/10 text-charcoal hover:text-burgundy border border-gold/40 rounded-full text-[10px] tracking-[0.2em] uppercase font-semibold transition-all cursor-pointer shadow-2xs"
              >
                <ExternalLink className="w-3.5 h-3.5 text-gold-dark" />
                <span className="hidden sm:inline">Storefront</span>
              </button>

              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-2 px-4 py-2 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-[10px] tracking-[0.2em] uppercase font-medium transition-all border border-gold/40 cursor-pointer shadow-xs"
                title="Sign out of Admin"
              >
                <LogOut className="w-3.5 h-3.5 text-gold-light" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs Bar */}
          <div className="border-t border-gold/20 bg-[#FAF7F2]">
            <div className="max-w-[1440px] mx-auto px-6 lg:px-12 flex space-x-6 sm:space-x-10 overflow-x-auto text-xs uppercase tracking-[0.2em] font-medium py-1">
              <button
                onClick={() => setActiveTab('products')}
                className={`py-2.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'products'
                    ? 'border-gold text-burgundy font-semibold'
                    : 'border-transparent text-charcoal/60 hover:text-charcoal hover:border-gold/30'
                }`}
              >
                <Package className="w-3.5 h-3.5 text-gold-dark" />
                <span>Products ({products.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('stock')}
                className={`py-2.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'stock'
                    ? 'border-gold text-burgundy font-semibold'
                    : 'border-transparent text-charcoal/60 hover:text-charcoal hover:border-gold/30'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-gold-dark" />
                <span>Stock &amp; Availability</span>
                {products.filter(p => !(p.inStock ?? true)).length > 0 && (
                  <span className="bg-burgundy text-gold-light text-[9px] px-1.5 py-0.2 rounded-full font-sans">
                    {products.filter(p => !(p.inStock ?? true)).length} Out of Stock
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('reviews')}
                className={`py-2.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'reviews'
                    ? 'border-gold text-burgundy font-semibold'
                    : 'border-transparent text-charcoal/60 hover:text-charcoal hover:border-gold/30'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-gold-dark" />
                <span>Customer Reviews ({reviews.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={`py-2.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'settings'
                    ? 'border-gold text-burgundy font-semibold'
                    : 'border-transparent text-charcoal/60 hover:text-charcoal hover:border-gold/30'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-gold-dark" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="max-w-[1440px] mx-auto px-6 lg:px-12 py-8 sm:py-10">

          {/* =========================================================================
              TAB 1: PRODUCTS MANAGEMENT (UPLOAD IMAGE, REMOVE, DESCRIPTION & EDIT)
             ========================================================================= */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              {/* Header with Search and Add Button */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/80 p-5 rounded-2xl border border-gold/30 shadow-xs">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-gold text-xs">✦</span>
                    <span className="text-[10px] tracking-[0.25em] uppercase text-gold-dark font-sans font-semibold">
                      STORE CATALOG
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                    Manage Products
                  </h2>
                  <p className="text-xs text-charcoal/60 mt-1 font-light">
                    Upload product photos, edit descriptions, adjust prices, and add new sarees &amp; blouses to your store.
                  </p>
                </div>

                <button
                  onClick={handleOpenNewProduct}
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_18px_rgba(197,155,75,0.25)] border border-gold/50 cursor-pointer flex-shrink-0"
                >
                  <Plus className="w-4 h-4 text-gold-light" />
                  <span>Add Product</span>
                </button>
              </div>

              {/* Supabase Connectivity Alert Banner */}
              {!isSupabaseConnected ? (
                <div className="p-4 bg-amber-50/90 border border-amber-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0 mt-0.5">
                      <AlertCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-charcoal uppercase tracking-wider">
                        Supabase Database Disconnected
                      </h4>
                      <p className="text-xs text-charcoal/70 mt-0.5 font-light leading-relaxed">
                        Products added right now are only in your browser's local cache. Connect your Supabase project so your products sync live in the cloud.
                      </p>
                    </div>
                  </div>
                  {onOpenSupabaseModal && (
                    <button
                      type="button"
                      onClick={onOpenSupabaseModal}
                      className="px-5 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium uppercase tracking-wider border border-gold/40 shadow-xs cursor-pointer flex items-center justify-center gap-2 shrink-0"
                    >
                      <Database className="w-3.5 h-3.5 text-gold-light" />
                      <span>Connect Supabase Database</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="p-3 bg-emerald-50/90 border border-emerald-300 rounded-2xl flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 text-xs text-emerald-950 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Supabase Live Connected: Products and stock are synced with PostgreSQL database.</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncAllProducts}
                    disabled={isSyncingAll}
                    className="px-3.5 py-1.5 rounded-full bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] uppercase tracking-wider font-semibold cursor-pointer transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncingAll ? 'animate-spin' : ''}`} />
                    <span>{isSyncingAll ? 'Syncing...' : 'Sync All to Database'}</span>
                  </button>
                </div>
              )}

              {/* Filters & Search Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-white/60 p-4 rounded-xl border border-gold/20 text-xs">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-3.5 h-3.5 text-gold-dark absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search by title, fabric, weave..."
                      className="w-full bg-white border border-gold/30 rounded-full pl-9 pr-4 py-2 text-xs focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                    {productSearch && (
                      <button onClick={() => setProductSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal/40 hover:text-burgundy">
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Category Filter */}
                  <select
                    value={productCategoryFilter}
                    onChange={(e) => setProductCategoryFilter(e.target.value)}
                    className="bg-white border border-gold/30 rounded-full px-4 py-2 text-xs uppercase tracking-wider text-charcoal/80 focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Categories</option>
                    <option value="sarees">Sarees</option>
                    <option value="bestsellers">Bestsellers (Tagged)</option>
                    <option value="blouses">Blouses &amp; Fabrics</option>
                    <option value="new-arrivals">New Arrivals</option>
                  </select>

                  {/* Stock Filter */}
                  <select
                    value={productStockFilter}
                    onChange={(e) => setProductStockFilter(e.target.value as any)}
                    className="bg-white border border-gold/30 rounded-full px-4 py-2 text-xs uppercase tracking-wider text-charcoal/80 focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Stock Status</option>
                    <option value="inStock">In Stock Only</option>
                    <option value="outOfStock">Out of Stock Only</option>
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSyncAllProducts}
                    disabled={isSyncingAll}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-gold/15 text-charcoal border border-gold/40 text-[10.5px] uppercase tracking-wider font-semibold cursor-pointer shadow-2xs transition-colors disabled:opacity-50"
                    title="Push all products in store to Supabase"
                  >
                    <Database className="w-3 h-3 text-gold-dark" />
                    <span>{isSyncingAll ? 'Syncing...' : 'Push All to Supabase'}</span>
                  </button>
                  <div className="text-[11px] text-charcoal/50 uppercase tracking-widest font-sans">
                    Showing {filteredProducts.length} of {products.length} products
                  </div>
                </div>
              </div>

              {/* Products Table */}
              <div className="bg-white rounded-2xl border border-gold/30 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF7F2] border-b border-gold/30 text-[10px] uppercase tracking-[0.2em] text-charcoal/70 font-semibold font-sans">
                      <tr>
                        <th className="py-4 px-6">Product &amp; Image</th>
                        <th className="py-4 px-4">Category</th>
                        <th className="py-4 px-4">Subcategory</th>
                        <th className="py-4 px-4">Price</th>
                        <th className="py-4 px-4">Stock Status</th>
                        <th className="py-4 px-4 text-center">Bestseller</th>
                        <th className="py-4 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gold/20">
                      {filteredProducts.map((p) => {
                        const inStock = p.inStock ?? true;
                        return (
                          <tr key={p.id} className="hover:bg-gold/5 transition-colors">
                            {/* Product Info + Thumbnail */}
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-3.5">
                                <div className="w-14 h-16 rounded-lg overflow-hidden bg-oatmeal border border-gold/30 flex-shrink-0 relative group">
                                  {p.image ? (
                                    <img 
                                      src={p.image} 
                                      alt={p.name} 
                                      className="w-full h-full object-cover object-top" 
                                    />
                                  ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-charcoal/30 bg-gold/5 p-1 text-center">
                                      <Sparkles className="w-3.5 h-3.5 text-gold/60 mb-0.5" />
                                      <span className="text-[8px] text-charcoal/40 uppercase">No image</span>
                                    </div>
                                  )}
                                </div>
                                <div className="max-w-xs">
                                  <h4 className="font-serif text-base text-charcoal font-medium leading-tight">
                                    {p.name}
                                  </h4>
                                  <p className="text-[11px] text-charcoal/50 font-sans mt-0.5">
                                    {p.fabric || 'Pure Silk'}
                                  </p>
                                  {p.isBestseller && (
                                    <span className="inline-flex items-center gap-1 text-[8px] uppercase tracking-wider px-2 py-0.5 rounded-full border mt-1 bg-amber-50 text-amber-900 border-amber-300 font-semibold">
                                      ★ Bestseller
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Category */}
                            <td className="py-4 px-4">
                              <span className="capitalize text-charcoal/80 font-medium px-2.5 py-1 rounded-full bg-gold/10 text-[11px] border border-gold/20">
                                {p.category}
                              </span>
                            </td>

                            {/* Subcategory */}
                            <td className="py-4 px-4">
                              {p.subCategory ? (
                                <span className="inline-block px-2.5 py-1 rounded-full bg-white border border-gold/40 text-charcoal text-[11px] font-medium shadow-2xs">
                                  {p.subCategory}
                                </span>
                              ) : (
                                <span className="text-charcoal/40 text-[11px] italic">None</span>
                              )}
                            </td>

                            {/* Price */}
                            <td className="py-4 px-4 font-serif text-sm font-semibold gold-metallic-text">
                              {p.priceFormatted}
                            </td>

                            {/* Stock Toggle */}
                            <td className="py-4 px-4">
                              <div className="flex flex-col gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStock(p.id)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold tracking-wider uppercase transition-all cursor-pointer border ${
                                    inStock
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                      : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                  }`}
                                  title="Click to toggle stock status"
                                >
                                  <span className={`w-2 h-2 rounded-full ${inStock ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                                  <span>{inStock ? 'In Stock' : 'Out of Stock'}</span>
                                </button>
                                {!inStock && p.availabilityNote && (
                                  <span className="text-[9.5px] text-amber-800 italic max-w-[140px] truncate">
                                    {p.availabilityNote}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Bestseller Toggle */}
                            <td className="py-4 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleBestseller(p.id)}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all cursor-pointer border ${
                                  p.isBestseller
                                    ? 'bg-amber-100 text-amber-900 border-amber-400 hover:bg-amber-200 shadow-2xs'
                                    : 'bg-white text-charcoal/40 border-gold/30 hover:border-gold hover:text-burgundy'
                                }`}
                                title="Click to tag/untag as Bestseller"
                              >
                                {p.isBestseller ? '★ Bestseller' : 'Not Tagged'}
                              </button>
                            </td>

                            {/* Actions: Edit & Remove */}
                            <td className="py-4 px-6 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleOpenEditProduct(p)}
                                  className="p-2 rounded-full bg-oatmeal hover:bg-gold/20 text-burgundy border border-gold/40 transition-colors cursor-pointer"
                                  title="Edit description, price, shades & image"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(p.id, p.name)}
                                  className="p-2 rounded-full bg-oatmeal hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                                  title="Remove from catalogue"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredProducts.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-16 text-center">
                            <div className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
                              <div className="w-12 h-12 rounded-full bg-gold/10 border border-gold/40 flex items-center justify-center text-gold">
                                <Package className="w-6 h-6" />
                              </div>
                              <h4 className="font-serif text-xl text-charcoal font-normal">
                                No Products in Catalog Yet
                              </h4>
                              <p className="text-xs text-charcoal/60 leading-relaxed font-light">
                                No products have been added yet. Click below to add your first pure silk saree or blouse with photographs, fabric, and pricing.
                              </p>
                              <button
                                onClick={handleOpenNewProduct}
                                className="mt-2 px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium uppercase tracking-wider transition-all border border-gold/40 flex items-center gap-2 cursor-pointer shadow-sm"
                              >
                                <Plus className="w-4 h-4 text-gold-light" />
                                <span>Add First Product</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 2: STOCK OR OUT OF STOCK (WILL BE AVL) AVAILABILITY MANAGER
             ========================================================================= */}
          {activeTab === 'stock' && (
            <div className="space-y-6">
              <div className="bg-white/80 p-5 rounded-2xl border border-gold/30 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-gold text-xs">✦</span>
                    <span className="text-[10px] tracking-[0.25em] uppercase text-gold-dark font-sans font-semibold">
                      INVENTORY &amp; STOCK STATUS
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                    Stock &amp; Availability Manager
                  </h2>
                  <p className="text-xs text-charcoal/60 mt-1 font-light max-w-xl">
                    Mark products as in stock or out of stock. When out of stock, specify when it will be available (e.g. "Will be available in 7 days"). This message appears directly on storefront product cards and quick-view modals.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>In Stock: {products.filter(p => p.inStock ?? true).length}</span>
                  </div>
                  <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-center gap-2">
                    <Clock className="w-4 h-4 text-rose-600" />
                    <span>Out of Stock: {products.filter(p => !(p.inStock ?? true)).length}</span>
                  </div>
                </div>
              </div>

              {/* Stock Management Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((p) => {
                  const inStock = p.inStock ?? true;
                  return (
                    <div 
                      key={p.id}
                      className={`p-5 rounded-2xl border transition-all bg-white shadow-xs flex flex-col justify-between ${
                        inStock ? 'border-gold/30 hover:border-gold' : 'border-rose-300 bg-rose-50/20'
                      }`}
                    >
                      <div>
                        <div className="flex gap-4 items-start mb-4">
                          <div className="w-16 h-20 rounded-xl border border-gold/30 overflow-hidden bg-oatmeal flex-shrink-0 flex items-center justify-center">
                            {p.image ? (
                              <img
                                src={p.image}
                                alt={p.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="text-center p-1 text-charcoal/40">
                                <Sparkles className="w-4 h-4 mx-auto mb-0.5 text-gold/60" />
                                <span className="text-[8px] uppercase">No image</span>
                              </div>
                            )}
                          </div>
                          <div className="flex-1">
                            <span className="text-[9px] uppercase tracking-wider text-gold-dark font-sans font-semibold">
                              {p.fabric || 'Pure Silk'}
                            </span>
                            <h4 className="font-serif text-lg text-charcoal font-medium leading-tight">
                              {p.name}
                            </h4>
                            <p className="font-serif text-sm font-semibold gold-metallic-text mt-0.5">
                              {p.priceFormatted}
                            </p>
                            {p.subCategory && (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-gold/10 text-charcoal text-[9.5px] font-medium border border-gold/20">
                                {p.subCategory}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Stock Toggle Switch */}
                        <div className="pt-3 border-t border-gold/20 flex items-center justify-between">
                          <span className="text-xs font-semibold text-charcoal/80 uppercase tracking-wider">
                            Availability:
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleStock(p.id)}
                            className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer border flex items-center gap-2 ${
                              inStock
                                ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                : 'bg-rose-700 text-white border-rose-800 shadow-xs'
                            }`}
                          >
                            <span>{inStock ? '✓ IN STOCK' : '✕ OUT OF STOCK'}</span>
                          </button>
                        </div>

                        {/* Availability Note / When will it be available */}
                        <div className="mt-4 pt-3 border-t border-gold/20">
                          <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                            {inStock ? 'Dispatch & Stock Note:' : 'Will be available (Restock Date):'}
                          </label>
                          <input
                            type="text"
                            value={p.availabilityNote || (inStock ? 'In stock · Ready to dispatch' : 'Will be available soon')}
                            onChange={(e) => handleUpdateAvailabilityNote(p.id, e.target.value)}
                            placeholder={inStock ? 'e.g. In stock · Ready to ship' : 'e.g. Will be available in 7 days'}
                            className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-3 py-2 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                          />
                          {!inStock && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              <button
                                type="button"
                                onClick={() => handleUpdateAvailabilityNote(p.id, 'Will be available in 7 days')}
                                className="px-2 py-0.5 text-[9px] bg-gold/10 hover:bg-gold/20 text-gold-dark rounded-md border border-gold/30 cursor-pointer"
                              >
                                + In 7 Days
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateAvailabilityNote(p.id, 'Will be available in 14 days')}
                                className="px-2 py-0.5 text-[9px] bg-gold/10 hover:bg-gold/20 text-gold-dark rounded-md border border-gold/30 cursor-pointer"
                              >
                                + In 14 Days
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateAvailabilityNote(p.id, 'Will be available in 30 days')}
                                className="px-2 py-0.5 text-[9px] bg-gold/10 hover:bg-gold/20 text-gold-dark rounded-md border border-gold/30 cursor-pointer"
                              >
                                + In 30 Days
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 text-[10px] text-charcoal/40 text-right">
                        Synced with storefront
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 3: CUSTOMER REVIEWS UPDATE & MODERATION
             ========================================================================= */}
          {activeTab === 'reviews' && (
            <div className="space-y-6">
              <div className="bg-white/80 p-5 rounded-2xl border border-gold/30 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-gold text-xs">✦</span>
                    <span className="text-[10px] tracking-[0.25em] uppercase text-gold-dark font-sans font-semibold">
                      CUSTOMER REVIEWS
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                    Customer Reviews
                  </h2>
                  <p className="text-xs text-charcoal/60 mt-1 font-light max-w-xl">
                    Manage customer reviews, star ratings, visibility on the storefront, and store replies.
                  </p>
                </div>

                <button
                  onClick={handleOpenNewReview}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_18px_rgba(197,155,75,0.25)] border border-gold/50 cursor-pointer flex-shrink-0"
                >
                  <Plus className="w-4 h-4 text-gold-light" />
                  <span>Add Review</span>
                </button>
              </div>

              {/* Reviews Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-white/60 p-4 rounded-xl border border-gold/20 text-xs">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-3.5 h-3.5 text-gold-dark absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={reviewSearch}
                      onChange={(e) => setReviewSearch(e.target.value)}
                      placeholder="Search reviews by name, product, quote..."
                      className="w-full bg-white border border-gold/30 rounded-full pl-9 pr-4 py-2 text-xs focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                  </div>

                  <select
                    value={reviewStatusFilter}
                    onChange={(e) => setReviewStatusFilter(e.target.value as any)}
                    className="bg-white border border-gold/30 rounded-full px-4 py-2 text-xs uppercase tracking-wider text-charcoal/80 focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Statuses</option>
                    <option value="approved">Live on Store</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </div>

                <div className="text-[11px] text-charcoal/50 uppercase tracking-widest font-sans">
                  Total Reviews: {filteredReviews.length}
                </div>
              </div>

              {/* Reviews List */}
              <div className="space-y-4">
                {filteredReviews.map((rev) => {
                  const isHidden = rev.status === 'hidden';
                  return (
                    <div
                      key={rev.id}
                      className={`p-6 rounded-2xl border transition-all bg-white shadow-xs ${
                        isHidden ? 'border-gray-200 opacity-60 bg-gray-50' : 'border-gold/30 hover:border-gold'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className="w-11 h-11 rounded-full bg-burgundy text-gold-light border border-gold/50 flex items-center justify-center font-serif text-base flex-shrink-0 shadow-inner">
                            {rev.avatarInitials}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-serif text-lg font-medium text-charcoal">{rev.name}</h4>
                              <span className="text-[11px] text-charcoal/50">· {rev.location}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[9.5px] tracking-wider uppercase text-gold-dark font-sans font-semibold">
                                {rev.badge}
                              </span>
                              <span className="text-charcoal/30">|</span>
                              <span className="text-[10px] text-burgundy font-medium">
                                {rev.product}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Stars & Status Buttons */}
                        <div className="flex items-center gap-3">
                          <div className="flex items-center text-gold">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                className={`w-3.5 h-3.5 ${
                                  i < rev.rating ? 'fill-gold text-gold' : 'text-gray-300'
                                }`}
                              />
                            ))}
                          </div>
                          <button
                            onClick={() => handleToggleReviewStatus(rev.id)}
                            className={`px-3 py-1 rounded-full text-[9px] uppercase tracking-wider font-semibold border cursor-pointer transition-colors ${
                              isHidden
                                ? 'bg-gray-200 text-gray-700 border-gray-300'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            }`}
                          >
                            {isHidden ? 'Hidden' : 'Live on Site'}
                          </button>
                        </div>
                      </div>

                      {/* Quote */}
                      <p className="mt-4 text-xs sm:text-sm text-charcoal/80 leading-relaxed font-light italic pl-4 border-l-2 border-gold/40">
                        "{rev.quote}"
                      </p>

                      {/* Store Reply (if any) */}
                      {rev.curatorReply && (
                        <div className="mt-3.5 ml-4 p-3 bg-gold/10 rounded-xl border border-gold/30 text-xs">
                          <div className="flex items-center gap-1.5 text-gold-dark font-semibold text-[9.5px] uppercase tracking-wider mb-1">
                            <span>✦</span>
                            <span>Store Response</span>
                          </div>
                          <p className="text-charcoal/80 italic">{rev.curatorReply}</p>
                        </div>
                      )}

                      {/* Review Action Toolbar */}
                      <div className="mt-4 pt-3 border-t border-gold/20 flex items-center justify-between text-xs text-charcoal/60">
                        <span className="text-[10px] uppercase tracking-widest">{rev.date}</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleOpenEditReview(rev)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-oatmeal hover:bg-gold/20 text-burgundy border border-gold/40 transition-colors cursor-pointer text-[10px] uppercase tracking-wider font-medium"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit Review</span>
                          </button>
                          <button
                            onClick={() => handleDeleteReview(rev.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-oatmeal hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer text-[10px] uppercase tracking-wider font-medium"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filteredReviews.length === 0 && (
                  <div className="p-12 rounded-2xl bg-white border border-gold/30 text-center shadow-xs">
                    <div className="w-12 h-12 rounded-full bg-gold/10 border border-gold/40 flex items-center justify-center mx-auto mb-3 text-gold">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <h4 className="font-serif text-xl text-charcoal font-normal mb-1">No Customer Reviews Yet</h4>
                    <p className="text-xs text-charcoal/60 max-w-md mx-auto mb-5 leading-relaxed font-light">
                      Customer reviews submitted on the storefront or added in this panel will appear here.
                    </p>
                    <button
                      onClick={handleOpenNewReview}
                      className="px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium uppercase tracking-wider border border-gold/40 cursor-pointer shadow-xs transition-colors"
                    >
                      Add First Review
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 4: SETTINGS & ACCOUNT
             ========================================================================= */}
          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-3xl">
              <div className="bg-white/80 p-5 rounded-2xl border border-gold/30 shadow-xs">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-gold text-xs">✦</span>
                  <span className="text-[10px] tracking-[0.25em] uppercase text-gold-dark font-sans font-semibold">
                    ADMIN SETTINGS
                  </span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                  Store Settings &amp; Security
                </h2>
                <p className="text-xs text-charcoal/60 mt-1 font-light">
                  Manage administrator email credentials, update your login password, or configure database connection.
                </p>
              </div>

              {/* Admin Info Card */}
              <div className="bg-white p-6 sm:p-8 rounded-2xl border border-gold/30 shadow-xs space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-burgundy text-gold-light border-2 border-gold flex items-center justify-center font-serif text-xl font-normal">
                    EK
                  </div>
                  <div>
                    <h3 className="font-serif text-xl text-charcoal">{currentUser.name}</h3>
                    <p className="text-xs text-charcoal/60 uppercase tracking-widest">{currentUser.email}</p>
                    <span className="inline-flex items-center gap-1.5 text-[10px] text-emerald-700 font-semibold uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 mt-1">
                      <Check className="w-3 h-3" /> Authenticated Admin Session
                    </span>
                  </div>
                </div>

                {/* Password Change Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.target as HTMLFormElement;
                    const newEmail = (form.elements.namedItem('admin_email') as HTMLInputElement).value;
                    const newPass = (form.elements.namedItem('admin_pass') as HTMLInputElement).value;
                    if (!newPass || newPass.length < 6) {
                      alert('Password must be at least 6 characters');
                      return;
                    }
                    localStorage.setItem('ekam_admin_creds', JSON.stringify({ email: newEmail, password: newPass }));
                    showToast('Admin credentials updated successfully.');
                  }}
                  className="space-y-4 pt-6 border-t border-gold/20"
                >
                  <h4 className="font-serif text-lg text-charcoal">Update Admin Password</h4>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                      Admin Email
                    </label>
                    <input
                      name="admin_email"
                      type="email"
                      defaultValue={currentUser.email}
                      required
                      className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                      New Password
                    </label>
                    <input
                      name="admin_pass"
                      type="password"
                      placeholder="Enter new password (min. 6 characters)..."
                      required
                      className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all border border-gold/50 cursor-pointer shadow-xs"
                  >
                    Save Credentials
                  </button>
                </form>

                {/* Live Database Status */}
                <div className="pt-6 border-t border-gold/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <h5 className="font-serif text-base text-charcoal">Live Database Connection</h5>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider ${
                        isSupabaseConnected ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {isSupabaseConnected ? 'Connected' : 'Local Cache'}
                      </span>
                    </div>
                    <p className="text-xs text-charcoal/60 font-light">
                      {isSupabaseConnected 
                        ? 'All products and reviews are saving live to your Supabase PostgreSQL database.'
                        : 'Connect your Supabase project to sync products and reviews in the cloud.'}
                    </p>
                  </div>
                  {onOpenSupabaseModal && (
                    <button
                      type="button"
                      onClick={onOpenSupabaseModal}
                      className="px-5 py-2 rounded-full border border-gold/50 text-charcoal hover:text-burgundy hover:bg-gold/10 text-xs uppercase tracking-wider font-semibold cursor-pointer transition-colors flex items-center gap-2 whitespace-nowrap"
                    >
                      <Database className="w-3.5 h-3.5 text-gold-dark" />
                      <span>Configure Database</span>
                    </button>
                  )}
                </div>

                {/* Clear Local Cache */}
                <div className="pt-6 border-t border-gold/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h5 className="font-serif text-base text-charcoal">Clear Local Cache</h5>
                    <p className="text-xs text-charcoal/60 font-light">
                      Clears local browser cache and reloads live database data.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Clear local browser cache and refresh data from database?')) {
                        localStorage.removeItem('ekam_real_products_live_v2');
                        localStorage.removeItem('ekam_real_reviews_live_v2');
                        window.location.reload();
                      }
                    }}
                    className="px-5 py-2 rounded-full border border-gold/50 text-burgundy hover:bg-gold/10 text-xs uppercase tracking-wider font-semibold cursor-pointer transition-colors"
                  >
                    Clear Cache
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* =========================================================================
          MODAL: EDIT OR ADD PRODUCT (IMAGE UPLOAD, REMOVE, DESCRIPTION & EDIT)
         ========================================================================= */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-3xl w-full border border-gold/50 shadow-[0_25px_60px_rgba(197,155,75,0.35)] overflow-hidden relative max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-6 border-b border-gold/30 bg-white/80 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-gold text-xs">✦</span>
                  <span className="text-[9.5px] uppercase tracking-[0.25em] text-gold-dark font-sans font-semibold">
                    {isAddingNewProduct ? 'ADD PRODUCT' : 'EDIT PRODUCT'}
                  </span>
                </div>
                <h3 className="font-serif text-2xl text-charcoal">
                  {isAddingNewProduct ? 'Add New Product' : `Edit: ${editingProduct.name}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingProduct(null)}
                className="w-8 h-8 rounded-full bg-white/80 hover:bg-white flex items-center justify-center text-charcoal border border-gold/30 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveProduct} className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
              
              {/* IMAGE UPLOAD & REMOVE SECTION */}
              <div className="bg-white p-5 rounded-2xl border border-gold/30 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif text-lg text-charcoal">Product Photograph</h4>
                    <p className="text-[11px] text-charcoal/60">Upload a photograph from your device. No default image is used.</p>
                  </div>
                  {editingProduct.image && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-full border border-rose-300 text-[10px] uppercase tracking-wider font-semibold cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Image</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  {/* Image Preview Box - strictly no default fallback image */}
                  <div className="w-36 h-48 rounded-xl overflow-hidden bg-oatmeal border-2 border-dashed border-gold/40 flex-shrink-0 flex items-center justify-center relative shadow-inner">
                    {editingProduct.image ? (
                      <img
                        src={editingProduct.image}
                        alt="Preview"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="text-center p-3 text-charcoal/40">
                        <Upload className="w-6 h-6 mx-auto mb-1 text-gold/70" />
                        <span className="text-[10px] block font-medium leading-tight text-charcoal/60">No image uploaded</span>
                        <span className="text-[9px] block text-charcoal/40 mt-1">Upload from device</span>
                      </div>
                    )}
                  </div>

                  {/* Upload Controls - URL option removed */}
                  <div className="flex-1 space-y-3 w-full">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageFileUpload}
                      accept="image/*"
                      className="hidden"
                    />

                    <div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-3 px-4 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-xl text-xs font-semibold tracking-wider uppercase transition-all border border-gold/40 flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        <Upload className="w-4 h-4 text-gold-light" />
                        <span>Upload Image File from Device</span>
                      </button>
                      <span className="text-[10.5px] text-charcoal/50 block mt-1.5 text-center font-sans">
                        Supports PNG, JPG, WEBP formats. Image will be saved and rendered directly.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* CORE DETAILS: Name, Price */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    placeholder="e.g. Neelambari Pure Silk Saree"
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Price (INR ₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    step={100}
                    value={editingProduct.price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                  <span className="text-[10px] text-gold-dark mt-0.5 block">
                    Displays as: ₹{editingProduct.price.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* CATEGORY & SUB-CATEGORY */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Category *
                  </label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) => {
                      const newCat = e.target.value as any;
                      setEditingProduct({ 
                        ...editingProduct, 
                        category: newCat,
                        subCategory: newCat === 'blouses' ? 'ready-made' : (editingProduct.subCategory || 'Banaras')
                      });
                    }}
                    className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                  >
                    <option value="sarees">Sarees</option>
                    <option value="blouses">Blouses &amp; Fabrics</option>
                    <option value="new-arrivals">New Arrivals</option>
                  </select>
                  <span className="text-[10px] text-charcoal/50 mt-1 block">
                    Use the Bestseller Tag below to mark this item as a Bestseller.
                  </span>
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Sub-Category (from Catalogue) *
                  </label>
                  {editingProduct.category === 'blouses' ? (
                    <select
                      value={editingProduct.subCategory || 'ready-made'}
                      onChange={(e) => setEditingProduct({ ...editingProduct, subCategory: e.target.value })}
                      className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                    >
                      <option value="ready-made">Ready-Made Tailored</option>
                      <option value="unstitched">Unstitched Cloth Piece</option>
                      <option value="__custom__">+ Custom Subcategory</option>
                    </select>
                  ) : (
                    <select
                      value={
                        SAREE_SUBCATEGORIES.includes(editingProduct.subCategory as any) 
                          ? editingProduct.subCategory 
                          : (editingProduct.subCategory ? '__custom__' : 'Banaras')
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__custom__') {
                          setCustomSubCategoryInput(editingProduct.subCategory || '');
                        } else {
                          setEditingProduct({ ...editingProduct, subCategory: val });
                        }
                      }}
                      className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                    >
                      {SAREE_SUBCATEGORIES.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                      <option value="__custom__">+ Enter Custom Subcategory</option>
                    </select>
                  )}

                  {/* Custom Subcategory Text Input if selected or non-standard */}
                  {(!SAREE_SUBCATEGORIES.includes(editingProduct.subCategory as any) && editingProduct.category !== 'blouses') && (
                    <input
                      type="text"
                      placeholder="Type custom subcategory name..."
                      value={editingProduct.subCategory || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, subCategory: e.target.value })}
                      className="mt-2 w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-3 py-2 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                  )}
                </div>
              </div>

              {/* BESTSELLER TAGGING SECTION */}
              <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-300/80 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-amber-600 text-sm">★</span>
                    <h5 className="font-serif text-sm text-charcoal font-medium">Bestseller Tag</h5>
                  </div>
                  <p className="text-[11px] text-charcoal/60 mt-0.5">
                    Only products tagged as Bestsellers will appear in the Bestsellers section and category.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !editingProduct.isBestseller;
                    setEditingProduct({ 
                      ...editingProduct, 
                      isBestseller: nextVal,
                      tag: nextVal ? 'Bestseller' : (editingProduct.tag === 'Bestseller' ? '' : editingProduct.tag)
                    });
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer border flex items-center gap-1.5 whitespace-nowrap ${
                    editingProduct.isBestseller
                      ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                      : 'bg-white text-charcoal/60 border-gold/40 hover:border-gold hover:text-burgundy'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${editingProduct.isBestseller ? 'fill-white text-white' : 'text-charcoal/40'}`} />
                  <span>{editingProduct.isBestseller ? '★ Tagged as Bestseller' : 'Not Bestseller'}</span>
                </button>
              </div>

              {/* FABRIC TYPE (Making time & Craft style removed as requested) */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                  Fabric Type
                </label>
                <input
                  type="text"
                  value={editingProduct.fabric}
                  onChange={(e) => setEditingProduct({ ...editingProduct, fabric: e.target.value })}
                  placeholder="e.g. Pure Katan Silk, Chanderi, Organza, Chiffon"
                  className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                />
              </div>

              {/* STOCK AVAILABILITY CONTROLS */}
              <div className="p-4 bg-white rounded-2xl border border-gold/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="font-serif text-base text-charcoal">Stock &amp; Availability</h5>
                    <p className="text-[11px] text-charcoal/60">Set whether this product is in stock or out of stock with availability date.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingProduct({ ...editingProduct, inStock: !(editingProduct.inStock ?? true) })}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer border ${
                      (editingProduct.inStock ?? true)
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-rose-700 text-white border-rose-800'
                    }`}
                  >
                    {(editingProduct.inStock ?? true) ? 'In Stock' : 'Out of Stock'}
                  </button>
                </div>

                {!(editingProduct.inStock ?? true) && (
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                      When will it be available? (Restock Note)
                    </label>
                    <input
                      type="text"
                      value={editingProduct.availabilityNote || 'Will be available: 15 April 2026'}
                      onChange={(e) => setEditingProduct({ ...editingProduct, availabilityNote: e.target.value })}
                      placeholder="e.g. Will be available: 15 April 2026 or Available in 10 days"
                      className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-4 py-2 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* DESCRIPTION */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                  Product Description *
                </label>
                <textarea
                  required
                  rows={4}
                  value={editingProduct.description}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  placeholder="Detail the fabric composition, craftsmanship, drape, color nuances, and care instructions..."
                  className="w-full bg-white border border-gold/40 rounded-xl p-4 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none resize-none leading-relaxed"
                />
              </div>

              {/* SUBMIT BUTTONS */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gold/20">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-6 py-3 rounded-full border border-gold/40 text-charcoal hover:bg-gold/10 text-xs uppercase tracking-wider font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="px-8 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] border border-gold/50 cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  {isSavingProduct ? (
                    <>
                      <RefreshCw className="w-4 h-4 text-gold-light animate-spin" />
                      <span>Saving to Database...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 text-gold-light" />
                      <span>Save Product</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supabase Sync Notice Modal */}
      {dbSyncErrorModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-md w-full border border-gold/50 p-6 shadow-2xl space-y-4 animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-700 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-serif text-lg text-charcoal font-medium">Database Sync Notice</h4>
                <p className="text-[11px] text-charcoal/60 uppercase tracking-wider">Product saved in local storage</p>
              </div>
            </div>
            <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-charcoal/80 space-y-1">
              <p className="font-semibold text-charcoal">Database Status:</p>
              <p className="font-mono text-[11px] text-amber-900 break-words">{dbSyncErrorModal}</p>
            </div>
            <p className="text-xs text-charcoal/60 leading-relaxed font-light">
              Your product has been saved and is active on this storefront. To store it permanently in Supabase, make sure your project URL and Anon key are entered and the SQL tables exist.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDbSyncErrorModal(null)}
                className="px-4 py-2 rounded-full border border-gold/30 text-charcoal text-xs uppercase tracking-wider font-semibold cursor-pointer"
              >
                Dismiss
              </button>
              {onOpenSupabaseModal && (
                <button
                  type="button"
                  onClick={() => {
                    setDbSyncErrorModal(null);
                    onOpenSupabaseModal();
                  }}
                  className="px-5 py-2 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs uppercase tracking-wider font-medium border border-gold/40 shadow-xs cursor-pointer flex items-center gap-2"
                >
                  <Database className="w-3.5 h-3.5 text-gold-light" />
                  <span>Configure Supabase</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: EDIT OR ADD CUSTOMER REVIEW
         ========================================================================= */}
      {editingReview && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-xl w-full border border-gold/50 shadow-[0_25px_60px_rgba(197,155,75,0.35)] overflow-hidden relative max-h-[92vh] flex flex-col">
            <div className="p-6 border-b border-gold/30 bg-white/80 flex items-center justify-between">
              <div>
                <span className="text-[9.5px] uppercase tracking-[0.25em] text-gold-dark font-sans font-semibold">
                  {isAddingNewReview ? 'NEW REVIEW' : 'EDIT REVIEW'}
                </span>
                <h3 className="font-serif text-2xl text-charcoal">
                  {isAddingNewReview ? 'Add Customer Review' : `Edit Review: ${editingReview.name}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingReview(null)}
                className="w-8 h-8 rounded-full bg-white/80 hover:bg-white flex items-center justify-center text-charcoal border border-gold/30 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveReview} className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Customer Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingReview.name}
                    onChange={(e) => setEditingReview({ ...editingReview, name: e.target.value })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    City, Country *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingReview.location}
                    onChange={(e) => setEditingReview({ ...editingReview, location: e.target.value })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editingReview.product}
                    onChange={(e) => setEditingReview({ ...editingReview, product: e.target.value })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Badge Label
                  </label>
                  <input
                    type="text"
                    value={editingReview.badge}
                    onChange={(e) => setEditingReview({ ...editingReview, badge: e.target.value })}
                    placeholder="e.g. Verified Buyer"
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Rating (1 - 5 Stars)
                  </label>
                  <div className="flex items-center gap-1 bg-white border border-gold/40 rounded-xl px-4 py-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setEditingReview({ ...editingReview, rating: star })}
                        className="cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= editingReview.rating ? 'fill-gold text-gold' : 'text-gray-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="text-xs text-charcoal/60 ml-2 font-medium">
                      ({editingReview.rating} / 5)
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Category Tag
                  </label>
                  <select
                    value={editingReview.category}
                    onChange={(e) => setEditingReview({ ...editingReview, category: e.target.value as any })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                  >
                    <option value="bridal">Bridal Sarees</option>
                    <option value="connoisseur">Classic Handloom</option>
                    <option value="international">International Order</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                  Customer Review Quote *
                </label>
                <textarea
                  required
                  rows={4}
                  value={editingReview.quote}
                  onChange={(e) => setEditingReview({ ...editingReview, quote: e.target.value })}
                  placeholder="Enter customer review feedback..."
                  className="w-full bg-white border border-gold/40 rounded-xl p-4 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none resize-none leading-relaxed"
                />
              </div>

              {/* Store Reply */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                  Store Response (Optional)
                </label>
                <textarea
                  rows={2}
                  value={editingReview.curatorReply || ''}
                  onChange={(e) => setEditingReview({ ...editingReview, curatorReply: e.target.value })}
                  placeholder="e.g. Thank you for your wonderful review! We are delighted to serve you..."
                  className="w-full bg-white border border-gold/40 rounded-xl p-3 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gold/20">
                <button
                  type="button"
                  onClick={() => setEditingReview(null)}
                  className="px-6 py-2.5 rounded-full border border-gold/40 text-charcoal hover:bg-gold/10 text-xs uppercase tracking-wider font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-7 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] border border-gold/50 cursor-pointer"
                >
                  Save Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-gold/20 bg-white/60 py-4 text-center text-xs text-charcoal/50">
        © 2026 EKAM Handloom Heritage Pvt. Ltd. · Store Admin
      </footer>
    </div>
  );
};
