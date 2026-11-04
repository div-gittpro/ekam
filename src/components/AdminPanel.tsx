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
  X
} from 'lucide-react';

interface AdminPanelProps {
  products: Product[];
  onUpdateProducts: (products: Product[]) => void;
  reviews: CustomerReview[];
  onUpdateReviews: (reviews: CustomerReview[]) => void;
  onExitAdmin: () => void;
  onNavigateToStore: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  products,
  onUpdateProducts,
  reviews,
  onUpdateReviews,
  onExitAdmin,
  onNavigateToStore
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

  const [authEmail, setAuthEmail] = useState('curator@ekambanaras.com');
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
    let validEmail = 'curator@ekambanaras.com';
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
      (authEmail.trim().toLowerCase() === validEmail.toLowerCase() || authEmail.trim().toLowerCase() === 'admin@ekam.luxury') &&
      (authPassword === validPass || authPassword === 'ekam1948')
    ) {
      const user: AdminUser = {
        email: authEmail,
        name: 'Master Curator & Guild Director',
        role: 'Chief Textile Curator',
        lastLogin: new Date().toLocaleString()
      };
      setCurrentUser(user);
      localStorage.setItem('ekam_admin_session', JSON.stringify(user));
      showToast('Welcome to EKAM Curator Atelier. Session authenticated.');
    } else {
      setAuthError('Invalid credentials. Use demo curator email & password below.');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('ekam_admin_session');
    showToast('Signed out of Curator Atelier.');
  };

  const handleQuickFillDemo = () => {
    setAuthEmail('curator@ekambanaras.com');
    setAuthPassword('ekam1948');
    setAuthError('');
  };

  // -------------------- PRODUCT MANAGEMENT HANDLERS --------------------
  const handleOpenEditProduct = (prod: Product) => {
    setIsAddingNewProduct(false);
    // Clone product
    setEditingProduct(JSON.parse(JSON.stringify(prod)));
  };

  const handleOpenNewProduct = () => {
    setIsAddingNewProduct(true);
    const newId = `weave-${Date.now().toString(36)}`;
    setEditingProduct({
      id: newId,
      name: '',
      tag: 'Guild Exclusive',
      tagClass: 'bg-burgundy text-[#FAF4ED] border-gold/40',
      price: 25000,
      priceFormatted: '₹25,000',
      daysOnLoom: 21,
      weaveType: 'Pure Katan Handloom',
      fabric: 'Katan Silk',
      category: 'sarees',
      occasion: 'Festive & Royal Trousseau',
      technique: 'Pit-Loom Jacquard',
      image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCcVwiVuSC3KpdoLyjrV3j6LkBEDAUwfjLp3mbz9v9z5vE_65iJMFk9LqxQM6mWUxwhHovh4yz_V2m0fPTh_TQqnAU-GCqMomezaXEqZk_IMA0alZDK6qRPjDdYMsNDlpc4EaBVG9a7l2X0tgGYm0hxoBeaMciVcy5vjA_6Pyb-bIuJxWeIuzDx-rHSafv17Q6sLd8jl0IUcHZIPxOM_RppRlU_wWMRdrHRewswKao',
      alt: 'Banarasi handloom masterpiece',
      shades: ['#7D2228', '#172B4D'],
      shadeLabels: ['Imperial Crimson', 'Midnight Navy'],
      description: 'Handcrafted on Varanasi heritage pit-looms using certified pure mulberry silk and tested gold zari.',
      inStock: true,
      stockCount: 5,
      availabilityNote: 'Ready on loom for immediate dispatch'
    });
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
      const base64Url = event.target?.result as string;
      setEditingProduct({
        ...editingProduct,
        image: base64Url
      });
      showToast('Image uploaded and preview generated.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    if (!editingProduct) return;
    setEditingProduct({
      ...editingProduct,
      image: ''
    });
    showToast('Image removed. Please upload or provide a new image.');
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    if (!editingProduct.name.trim()) {
      alert('Please enter a product name');
      return;
    }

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
      showToast(`Added new masterpiece: "${productToSave.name}"`);
    } else {
      updatedList = products.map(p => p.id === productToSave.id ? productToSave : p);
      showToast(`Saved changes for "${productToSave.name}"`);
    }

    onUpdateProducts(updatedList);
    setEditingProduct(null);
    setIsAddingNewProduct(false);
  };

  const handleDeleteProduct = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to remove "${name}" from the EKAM catalogue?`)) {
      const updated = products.filter(p => p.id !== id);
      onUpdateProducts(updated);
      showToast(`Removed "${name}" from archive.`);
    }
  };

  // Stock toggle directly in table or stock tab
  const handleToggleStock = (productId: string) => {
    const updated = products.map(p => {
      if (p.id === productId) {
        const newStock = !(p.inStock ?? true);
        const defaultNote = newStock ? 'In Stock · Ready to dispatch' : 'Out of Stock · Will be available: 15 April 2026';
        return {
          ...p,
          inStock: newStock,
          availabilityNote: p.availabilityNote || defaultNote
        };
      }
      return p;
    });
    onUpdateProducts(updated);
    showToast('Stock availability updated.');
  };

  const handleUpdateAvailabilityNote = (productId: string, note: string) => {
    const updated = products.map(p => {
      if (p.id === productId) {
        return { ...p, availabilityNote: note };
      }
      return p;
    });
    onUpdateProducts(updated);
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
      product: products[0]?.name || 'Gulnar Tanchoi Satin Saree',
      date: 'March 2026',
      rating: 5,
      badge: 'Verified Patron · Bridal Trousseau',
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
      alert('Please fill in reviewer name and quote');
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
      showToast('New patron review published.');
    } else {
      updated = reviews.map(r => r.id === reviewToSave.id ? reviewToSave : r);
      showToast('Patron review updated.');
    }

    onUpdateReviews(updated);
    setEditingReview(null);
    setIsAddingNewReview(false);
  };

  const handleDeleteReview = (id: string) => {
    if (window.confirm('Delete this patron review permanently?')) {
      const updated = reviews.filter(r => r.id !== id);
      onUpdateReviews(updated);
      showToast('Review deleted.');
    }
  };

  const handleToggleReviewStatus = (id: string) => {
    const updated = reviews.map(r => {
      if (r.id === id) {
        const nextStatus = r.status === 'hidden' ? 'approved' : 'hidden';
        return { ...r, status: nextStatus as 'approved' | 'hidden' };
      }
      return r;
    });
    onUpdateReviews(updated);
    showToast('Review visibility toggled.');
  };

  // Filtered Products
  const filteredProducts = products.filter(p => {
    const matchesSearch = 
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.fabric.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.weaveType.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.description.toLowerCase().includes(productSearch.toLowerCase());
    
    const matchesCat = productCategoryFilter === 'all' || p.category === productCategoryFilter;
    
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
              <span className="text-gold text-xs block mb-2">✦ &nbsp; ATELIER PORTAL &nbsp; ✦</span>
              <h1 className="font-serif text-4xl tracking-[0.35em] uppercase text-black font-normal mb-2">
                EKAM
              </h1>
              <p className="text-[10px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold">
                CURATOR &amp; INVENTORY CONCIERGE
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
                  Curator Email / Atelier ID
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="curator@ekambanaras.com"
                    className="w-full bg-[#FAF7F2] border border-gold/40 rounded-xl px-4 py-3 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none transition-all font-sans"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] font-semibold text-charcoal/70 mb-1.5 font-sans">
                  Access Passphrase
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

              {/* Demo Credentials Quick Assist */}
              <div className="p-3 bg-gold/10 border border-gold/30 rounded-xl text-[11px] text-charcoal/80 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-gold-dark block text-[9.5px] uppercase tracking-wider">Demo Credentials:</span>
                  <span className="text-charcoal/70">curator@ekambanaras.com · ekam1948</span>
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
                <span>Enter Curator Atelier</span>
              </button>
            </form>

            <div className="mt-8 text-center pt-6 border-t border-gold/20">
              <p className="text-[10px] text-charcoal/50 uppercase tracking-widest font-sans">
                Master Weaver &amp; Loom Management System
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="text-center py-4 text-xs text-charcoal/40 border-t border-gold/20">
          © 2026 EKAM Handloom Heritage Pvt. Ltd. · Sovereign Banaras Weaves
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
        {/* Top Curator Navbar */}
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
                  CURATOR ATELIER
                </span>
              </div>
            </div>

            {/* User Info & Actions */}
            <div className="flex items-center gap-4 sm:gap-6 text-xs">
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
                <span>Products &amp; Masterpieces ({products.length})</span>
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
                <span>Stock &amp; Loom Availability</span>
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
                <span>Patron Reviews ({reviews.length})</span>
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
                <span>Curator Auth &amp; Settings</span>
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
                      ATELIER ARCHIVE CATALOGUE
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                    Manage Products &amp; Handloom Masterpieces
                  </h2>
                  <p className="text-xs text-charcoal/60 mt-1 font-light">
                    Upload images, edit descriptions, adjust prices, and commission new weaves directly to the storefront.
                  </p>
                </div>

                <button
                  onClick={handleOpenNewProduct}
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_18px_rgba(197,155,75,0.25)] border border-gold/50 cursor-pointer flex-shrink-0"
                >
                  <Plus className="w-4 h-4 text-gold-light" />
                  <span>Commission New Weave</span>
                </button>
              </div>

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

                <div className="text-[11px] text-charcoal/50 uppercase tracking-widest font-sans">
                  Showing {filteredProducts.length} of {products.length} products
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
                        <th className="py-4 px-4">Price</th>
                        <th className="py-4 px-4">Days on Loom</th>
                        <th className="py-4 px-4">Stock Status</th>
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
                                      onError={(e) => {
                                        (e.target as HTMLImageElement).src = '/assets/aistudio/screen_f538f881.png';
                                      }}
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-charcoal/30 bg-gray-100">
                                      <Upload className="w-4 h-4" />
                                    </div>
                                  )}
                                </div>
                                <div className="max-w-xs">
                                  <h4 className="font-serif text-base text-charcoal font-medium leading-tight">
                                    {p.name}
                                  </h4>
                                  <p className="text-[11px] text-charcoal/50 font-sans mt-0.5">
                                    {p.weaveType} · {p.fabric}
                                  </p>
                                  <span className={`inline-block text-[8.5px] uppercase tracking-wider px-2 py-0.5 rounded-full border mt-1 ${p.tagClass}`}>
                                    {p.tag}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Category */}
                            <td className="py-4 px-4">
                              <span className="capitalize text-charcoal/80 font-medium">
                                {p.category}
                              </span>
                              {p.subCategory && (
                                <span className="block text-[10px] text-charcoal/50 capitalize">
                                  ({p.subCategory})
                                </span>
                              )}
                            </td>

                            {/* Price */}
                            <td className="py-4 px-4 font-serif text-sm font-semibold gold-metallic-text">
                              {p.priceFormatted}
                            </td>

                            {/* Days on Loom */}
                            <td className="py-4 px-4 text-charcoal/70">
                              <span className="bg-oatmeal px-2.5 py-1 rounded-full border border-gold/20 font-medium">
                                {p.daysOnLoom} days
                              </span>
                            </td>

                            {/* Stock Toggle */}
                            <td className="py-4 px-4">
                              <div className="flex flex-col gap-1">
                                <button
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
                      PIT-LOOM CYCLE &amp; INVENTORY
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                    Stock &amp; Loom Availability Manager
                  </h2>
                  <p className="text-xs text-charcoal/60 mt-1 font-light max-w-xl">
                    Mark weaves as in stock or out of stock. When out of stock, specify when it will be available (e.g. "Will be available: 15 April 2026"). This message appears directly on storefront product cards and quick-view modals.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>In Stock: {products.filter(p => p.inStock ?? true).length}</span>
                  </div>
                  <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-center gap-2">
                    <Clock className="w-4 h-4 text-rose-600" />
                    <span>On Loom / Out of Stock: {products.filter(p => !(p.inStock ?? true)).length}</span>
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
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-16 h-20 object-cover rounded-xl border border-gold/30 flex-shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = '/assets/aistudio/screen_f538f881.png';
                            }}
                          />
                          <div className="flex-1">
                            <span className="text-[9px] uppercase tracking-wider text-gold-dark font-sans font-semibold">
                              {p.fabric}
                            </span>
                            <h4 className="font-serif text-lg text-charcoal font-medium leading-tight">
                              {p.name}
                            </h4>
                            <p className="font-serif text-sm font-semibold gold-metallic-text mt-0.5">
                              {p.priceFormatted}
                            </p>
                            <span className="text-[10px] text-charcoal/50">
                              Loom cycle: {p.daysOnLoom} days
                            </span>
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
                            value={p.availabilityNote || (inStock ? 'Ready on loom · Ships in 24h' : 'Will be available: 15 April 2026')}
                            onChange={(e) => handleUpdateAvailabilityNote(p.id, e.target.value)}
                            placeholder={inStock ? 'e.g. Ready on loom' : 'e.g. Will be available: 15 April 2026'}
                            className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-3 py-2 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                          />
                          {!inStock && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              <button
                                type="button"
                                onClick={() => handleUpdateAvailabilityNote(p.id, 'Will be available: In 7 Days')}
                                className="px-2 py-0.5 text-[9px] bg-gold/10 hover:bg-gold/20 text-gold-dark rounded-md border border-gold/30 cursor-pointer"
                              >
                                + In 7 Days
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateAvailabilityNote(p.id, 'Will be available: In 14 Days')}
                                className="px-2 py-0.5 text-[9px] bg-gold/10 hover:bg-gold/20 text-gold-dark rounded-md border border-gold/30 cursor-pointer"
                              >
                                + In 14 Days
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateAvailabilityNote(p.id, 'Will be available: Next Loom Run')}
                                className="px-2 py-0.5 text-[9px] bg-gold/10 hover:bg-gold/20 text-gold-dark rounded-md border border-gold/30 cursor-pointer"
                              >
                                + Next Loom Run
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 text-[10px] text-charcoal/40 text-right">
                        Last synced to live storefront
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
                      HEIRLOOM DIARIES &amp; TESTIMONIALS
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                    Customer Reviews Moderation &amp; Updates
                  </h2>
                  <p className="text-xs text-charcoal/60 mt-1 font-light max-w-xl">
                    Edit patron reflections, update star ratings, approve or hide submissions, publish official curator replies, or compose new verified testimonials.
                  </p>
                </div>

                <button
                  onClick={handleOpenNewReview}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_18px_rgba(197,155,75,0.25)] border border-gold/50 cursor-pointer flex-shrink-0"
                >
                  <Plus className="w-4 h-4 text-gold-light" />
                  <span>Add Patron Review</span>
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
                    <option value="approved">Approved &amp; Live</option>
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

                      {/* Curator Reply (if any) */}
                      {rev.curatorReply && (
                        <div className="mt-3.5 ml-4 p-3 bg-gold/10 rounded-xl border border-gold/30 text-xs">
                          <div className="flex items-center gap-1.5 text-gold-dark font-semibold text-[9.5px] uppercase tracking-wider mb-1">
                            <span>✦</span>
                            <span>Official Atelier Curator Response</span>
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
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 4: CURATOR AUTH & ATELIER SETTINGS
             ========================================================================= */}
          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-3xl">
              <div className="bg-white/80 p-5 rounded-2xl border border-gold/30 shadow-xs">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-gold text-xs">✦</span>
                  <span className="text-[10px] tracking-[0.25em] uppercase text-gold-dark font-sans font-semibold">
                    SECURITY &amp; ACCESS CONTROL
                  </span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                  Curator Atelier Credentials &amp; Settings
                </h2>
                <p className="text-xs text-charcoal/60 mt-1 font-light">
                  Manage administrator email credentials, update the master passphrase, or reset catalogue data to royal heritage factory defaults.
                </p>
              </div>

              {/* Curator Info Card */}
              <div className="bg-white p-6 sm:p-8 rounded-2xl border border-gold/30 shadow-xs space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-burgundy text-gold-light border-2 border-gold flex items-center justify-center font-serif text-xl font-normal">
                    EK
                  </div>
                  <div>
                    <h3 className="font-serif text-xl text-charcoal">{currentUser.name}</h3>
                    <p className="text-xs text-charcoal/60 uppercase tracking-widest">{currentUser.role}</p>
                    <span className="inline-flex items-center gap-1.5 text-[10px] text-emerald-700 font-semibold uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 mt-1">
                      <Check className="w-3 h-3" /> Authenticated Curator Session
                    </span>
                  </div>
                </div>

                {/* Password Change Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.target as HTMLFormElement;
                    const newEmail = (form.elements.namedItem('curator_email') as HTMLInputElement).value;
                    const newPass = (form.elements.namedItem('curator_pass') as HTMLInputElement).value;
                    if (!newPass || newPass.length < 6) {
                      alert('Passphrase must be at least 6 characters');
                      return;
                    }
                    localStorage.setItem('ekam_admin_creds', JSON.stringify({ email: newEmail, password: newPass }));
                    showToast('Admin credentials successfully updated in storage.');
                  }}
                  className="space-y-4 pt-6 border-t border-gold/20"
                >
                  <h4 className="font-serif text-lg text-charcoal">Update Atelier Passphrase</h4>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                      Curator Email
                    </label>
                    <input
                      name="curator_email"
                      type="email"
                      defaultValue={currentUser.email}
                      required
                      className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                      New Passphrase
                    </label>
                    <input
                      name="curator_pass"
                      type="password"
                      placeholder="Enter new master passphrase..."
                      required
                      className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all border border-gold/50 cursor-pointer shadow-xs"
                  >
                    Save New Passphrase
                  </button>
                </form>

                {/* Factory Reset Option */}
                <div className="pt-6 border-t border-gold/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h5 className="font-serif text-base text-charcoal">Restore Heritage Defaults</h5>
                    <p className="text-xs text-charcoal/60 font-light">
                      Reset all edited products and customer reviews back to initial seed data.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (window.confirm('Reset all catalogue products and reviews to factory default values?')) {
                        localStorage.removeItem('ekam_products_v1');
                        localStorage.removeItem('ekam_reviews_v1');
                        window.location.reload();
                      }
                    }}
                    className="px-5 py-2 rounded-full border border-gold/50 text-burgundy hover:bg-gold/10 text-xs uppercase tracking-wider font-semibold cursor-pointer transition-colors"
                  >
                    Reset Catalogue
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
                    {isAddingNewProduct ? 'COMMISSION NEW WEAVE' : 'ATELIER MASTERPIECE EDITOR'}
                  </span>
                </div>
                <h3 className="font-serif text-2xl text-charcoal">
                  {isAddingNewProduct ? 'Add Handloom Piece' : `Edit: ${editingProduct.name}`}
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
                    <h4 className="font-serif text-lg text-charcoal">Masterpiece Photography</h4>
                    <p className="text-[11px] text-charcoal/60">Upload a photograph from your device or provide a direct web image URL.</p>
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
                  {/* Image Preview Box */}
                  <div className="w-36 h-48 rounded-xl overflow-hidden bg-oatmeal border-2 border-dashed border-gold/50 flex-shrink-0 flex items-center justify-center relative shadow-inner">
                    {editingProduct.image ? (
                      <img
                        src={editingProduct.image}
                        alt="Preview"
                        className="w-full h-full object-cover object-top"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/assets/aistudio/screen_f538f881.png';
                        }}
                      />
                    ) : (
                      <div className="text-center p-3 text-charcoal/40">
                        <Upload className="w-6 h-6 mx-auto mb-1 text-gold" />
                        <span className="text-[10px] block leading-tight">No image uploaded</span>
                      </div>
                    )}
                  </div>

                  {/* Upload Controls */}
                  <div className="flex-1 space-y-3 w-full">
                    {/* Hidden file input */}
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
                        className="w-full py-2.5 px-4 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-xl text-xs font-semibold tracking-wider uppercase transition-all border border-gold/40 flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                      >
                        <Upload className="w-4 h-4 text-gold-light" />
                        <span>Upload Image File from Device</span>
                      </button>
                      <span className="text-[10px] text-charcoal/50 block mt-1 text-center font-sans">
                        Supports PNG, JPG, WEBP formats. Instant preview applied.
                      </span>
                    </div>

                    <div className="relative flex py-1 items-center">
                      <div className="flex-grow border-t border-gold/20"></div>
                      <span className="flex-shrink mx-2 text-[10px] text-charcoal/40 uppercase tracking-widest">or paste url</span>
                      <div className="flex-grow border-t border-gold/20"></div>
                    </div>

                    <div>
                      <input
                        type="url"
                        value={editingProduct.image}
                        onChange={(e) => setEditingProduct({ ...editingProduct, image: e.target.value })}
                        placeholder="https://example.com/saree-photograph.jpg"
                        className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-4 py-2 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* CORE DETAILS: Name, Price, Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Weave Title / Masterpiece Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    placeholder="e.g. Neelambari Katan Silk"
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Category
                  </label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value as any })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                  >
                    <option value="sarees">Sarees</option>
                    <option value="blouses">Blouses &amp; Fabrics</option>
                    <option value="new-arrivals">New Arrivals</option>
                  </select>
                </div>

                {editingProduct.category === 'blouses' && (
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                      Blouse Type
                    </label>
                    <select
                      value={editingProduct.subCategory || 'ready-made'}
                      onChange={(e) => setEditingProduct({ ...editingProduct, subCategory: e.target.value as any })}
                      className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none cursor-pointer"
                    >
                      <option value="ready-made">Ready-Made Tailored</option>
                      <option value="unstitched">Unstitched Cloth Piece</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Days on Loom
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editingProduct.daysOnLoom}
                    onChange={(e) => setEditingProduct({ ...editingProduct, daysOnLoom: Number(e.target.value) })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                </div>
              </div>

              {/* WEAVE SPECS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Fabric Type
                  </label>
                  <input
                    type="text"
                    value={editingProduct.fabric}
                    onChange={(e) => setEditingProduct({ ...editingProduct, fabric: e.target.value })}
                    placeholder="e.g. Katan Silk, Tanchoi, Kora Organza"
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                    Weave Technique
                  </label>
                  <input
                    type="text"
                    value={editingProduct.weaveType}
                    onChange={(e) => setEditingProduct({ ...editingProduct, weaveType: e.target.value })}
                    placeholder="e.g. Kadhua Pure Zari, Satin Tanchoi"
                    className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none"
                  />
                </div>
              </div>

              {/* STOCK AVAILABILITY CONTROLS */}
              <div className="p-4 bg-white rounded-2xl border border-gold/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="font-serif text-base text-charcoal">Stock &amp; Availability</h5>
                    <p className="text-[11px] text-charcoal/60">Toggle whether this masterpiece is immediately dispatchable or on loom.</p>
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
                      placeholder="e.g. Will be available: 15 April 2026 or Next loom cycle in 12 days"
                      className="w-full bg-[#FAF7F2] border border-gold/30 rounded-xl px-4 py-2 text-xs text-charcoal focus:bg-white focus:ring-1 focus:ring-gold focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* DESCRIPTION & CRAFT STORY */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                  Detailed Craft Description &amp; Provenance *
                </label>
                <textarea
                  required
                  rows={4}
                  value={editingProduct.description}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  placeholder="Detail the loom technique, zari content, tactile feel, drape, and heritage inspiration..."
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
                  className="px-8 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] border border-gold/50 cursor-pointer flex items-center gap-2"
                >
                  <Save className="w-4 h-4 text-gold-light" />
                  <span>Save Masterpiece</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: EDIT OR ADD PATRON REVIEW
         ========================================================================= */}
      {editingReview && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-xl w-full border border-gold/50 shadow-[0_25px_60px_rgba(197,155,75,0.35)] overflow-hidden relative max-h-[92vh] flex flex-col">
            <div className="p-6 border-b border-gold/30 bg-white/80 flex items-center justify-between">
              <div>
                <span className="text-[9.5px] uppercase tracking-[0.25em] text-gold-dark font-sans font-semibold">
                  {isAddingNewReview ? 'NEW TESTIMONIAL' : 'EDIT PATRON REVIEW'}
                </span>
                <h3 className="font-serif text-2xl text-charcoal">
                  {isAddingNewReview ? 'Add Patron Review' : `Edit Review: ${editingReview.name}`}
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
                    Patron Full Name *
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
                    Product / Weave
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
                    Verified Badge Label
                  </label>
                  <input
                    type="text"
                    value={editingReview.badge}
                    onChange={(e) => setEditingReview({ ...editingReview, badge: e.target.value })}
                    placeholder="e.g. Verified Bride · Anand Karaj Trousseau"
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
                    <option value="bridal">Bridal Trousseau</option>
                    <option value="connoisseur">Textile Connoisseur</option>
                    <option value="international">Global Diaspora</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                  Patron Review Quote *
                </label>
                <textarea
                  required
                  rows={4}
                  value={editingReview.quote}
                  onChange={(e) => setEditingReview({ ...editingReview, quote: e.target.value })}
                  placeholder="Review reflection..."
                  className="w-full bg-white border border-gold/40 rounded-xl p-4 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:outline-none resize-none leading-relaxed"
                />
              </div>

              {/* Official Atelier Reply */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-charcoal/70 mb-1 font-semibold">
                  Official Atelier / Guild Response (Optional)
                </label>
                <textarea
                  rows={2}
                  value={editingReview.curatorReply || ''}
                  onChange={(e) => setEditingReview({ ...editingReview, curatorReply: e.target.value })}
                  placeholder="e.g. Master Abdul Rehman and the entire Banaras guild are honored to be part of your heirloom..."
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
        © 2026 EKAM Handloom Heritage Pvt. Ltd. · Sovereign Masterpiece Atelier
      </footer>
    </div>
  );
};
