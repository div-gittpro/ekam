/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  User, 
  ShoppingBag, 
  Heart, 
  X, 
  ChevronDown, 
  ArrowRight, 
  ArrowLeft, 
  ChevronRight, 
  Sparkles, 
  Filter,
  Star,
  CheckCircle2,
  Quote,
  Clock,
  Lock
} from 'lucide-react';
import { Product, CustomerReview, CartItem, Page } from './types';
import { AdminPanel } from './components/AdminPanel';
import { ProductCard } from './components/ProductCard';

const ALL_PRODUCTS: Product[] = [
  // Bestsellers & Sarees
  {
    id: 'gulnar-tanchoi',
    name: 'Gulnar Tanchoi',
    tag: 'Bestseller · Heirloom',
    tagClass: 'bg-burgundy text-[#FAF4ED] border-gold/40',
    price: 31200,
    priceFormatted: '₹31,200',
    daysOnLoom: 28,
    weaveType: 'Satin Tanchoi',
    fabric: 'Tanchoi Silk',
    category: 'sarees',
    isBestseller: true,
    isNewArrival: false,
    occasion: 'Wedding & Festive',
    technique: 'Tanchoi Satin',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCcVwiVuSC3KpdoLyjrV3j6LkBEDAUwfjLp3mbz9v9z5vE_65iJMFk9LqxQM6mWUxwhHovh4yz_V2m0fPTh_TQqnAU-GCqMomezaXEqZk_IMA0alZDK6qRPjDdYMsNDlpc4EaBVG9a7l2X0tgGYm0hxoBeaMciVcy5vjA_6Pyb-bIuJxWeIuzDx-rHSafv17Q6sLd8jl0IUcHZIPxOM_RppRlU_wWMRdrHRewswKao',
    alt: 'Gulnar Tanchoi - Crimson red and maroon Banarasi silk saree',
    shades: ['#822328', '#351C2C'],
    shadeLabels: ['Gulnar Crimson', 'Royal Aubergine'],
    description: 'An iconic master-loom Tanchoi showcasing intricate bird and floral motifs. Satin-weave finish provides fluid drape and extraordinary tactile softness without added weight.'
  },
  {
    id: 'neelambari-katan',
    name: 'Neelambari Katan',
    tag: 'Handspun Classic',
    tagClass: 'bg-white/90 backdrop-blur-sm text-burgundy border-gold/30',
    price: 24500,
    priceFormatted: '₹24,500',
    daysOnLoom: 26,
    weaveType: 'Pure Mulberry Katan',
    fabric: 'Katan Silk',
    category: 'sarees',
    isBestseller: true,
    isNewArrival: true,
    occasion: 'Wedding & Festive',
    technique: 'Katan Handloom',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuB0TQxTTpblDcnTbeS3-1XUI-GCgnJI82yX9MOl5SDC5iYkzDHR4I7pKXVRh_2HYlRC4hOV2CHuJCDTm2Ov2z27pvvmi0mXCj9vkqnXM42cq7rU8UEDB1SGbV-EZpdozqM72eXR0hkHKxiV30IWcmFTPaeQFbGRVTSJ-lksGMXmF63cp24MLoS-Xb37OTbOy-2iHiYE_Z4y44dFVEekcCeZ8kLNvvkZGIdQdhbmPf8',
    alt: 'Neelambari Katan - Royal navy blue and gold woven Banarasi silk saree',
    shades: ['#182B49', '#7D2228', '#324F3F'],
    shadeLabels: ['Midnight Indigo', 'Deep Crimson', 'Forest Jade'],
    description: 'Woven with certified pure mulberry katan silk on a pit loom in Madanpura. Features traditional floral jaal in fine tested zari that catches natural candlelight effortlessly.'
  },
  {
    id: 'kesar-kadhua',
    name: 'Kesar Kadhua',
    tag: 'Mastergrade',
    tagClass: 'bg-[#8E6322] text-[#FCFAF7] border-gold/30',
    price: 42000,
    priceFormatted: '₹42,000',
    daysOnLoom: 34,
    weaveType: 'Kadhua Pure Zari',
    fabric: 'Katan Silk',
    category: 'sarees',
    isBestseller: true,
    isNewArrival: true,
    occasion: 'Wedding & Festive',
    technique: 'Kadhua Hand-Jacquard',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCXoFLuG6qIbruULw3TZxtfhT5H7aC6A6H8pIfUL12vqpJ7tdadd0YsMQl91X_xKdomSyNVl7gDUC09j_1VcrITV1m_D_spno0xIBboWzrW5TdF5Q4kr1tm3hRsqrg5qKsSeltkXScrn5Phqwo6ra65BmrSW7MlUiaXiQ0NmBIodLEB0hwzTxRpBkpukKLMkFAQYOILdI5PhXAHGlA-8FlhrL-9vi4FExamYhEXcHM',
    alt: 'Kesar Kadhua - Mustard yellow and gold Tanchoi silk saree',
    shades: ['#BA7C28', '#5E2B2B'],
    shadeLabels: ['Kesar Gold', 'Old Burgundy'],
    description: 'Crafted using the ancient Kadhua technique where each bootie is individually hand-locked without floating threads on the reverse. Requires 34 painstaking days of continuous craftsmanship.'
  },
  {
    id: 'mehtab-organza',
    name: 'Mehtab Organza',
    tag: 'New Release',
    tagClass: 'bg-white/90 backdrop-blur-sm text-charcoal border-gold/30',
    price: 28000,
    priceFormatted: '₹28,000',
    daysOnLoom: 22,
    weaveType: 'Kora Organza Tissue',
    fabric: 'Kora Organza',
    category: 'sarees',
    isBestseller: true,
    isNewArrival: true,
    occasion: 'Wedding & Festive',
    technique: 'Kora Tissue',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBcaEcK77E_1uejGdSO7X_D4suj5r9B6ZUT5rKKBGwwUItGmw7YcSy7616o8xwojT54db2HEVoOL1fL_WKRvQtC6qU5XjYwT41dtuV5gP6HHyH0L064EBAs_wUYeJEIC4S4sJj124khEp-eIsmhCmGqF2Z7_tDhx4gnNNOQiuGHYRZdu7E9aklbbgC4qEQSSK81b7a_jWTvNq1PCOpccXGitTFOlK9OoUTH6Tr3gtw',
    alt: 'Mehtab Organza - Champagne gold and blush tissue organza Banarasi saree',
    shades: ['#E5DFD7', '#8E9B8F'],
    shadeLabels: ['Moonlit Silver-Gold', 'Pistachio Sage'],
    description: 'Ethereal translucent kora silk blended with pure spun silver-gold zari. Lightweight yet regal, designed for grand daytime celebrations and contemporary evening salons.'
  },
  // Additional Sarees & New Arrivals
  {
    id: 'shikargah-jangla',
    name: 'Shikargah Jangla Katan',
    tag: 'Royal Provenance',
    tagClass: 'bg-[#5A2027] text-gold-light border-gold/40',
    price: 48500,
    priceFormatted: '₹48,500',
    daysOnLoom: 38,
    weaveType: 'Jangla Shikargah',
    fabric: 'Katan Silk',
    category: 'sarees',
    isBestseller: false,
    isNewArrival: true,
    occasion: 'Wedding & Festive',
    technique: 'Naksha Hand-Jacquard',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCcVwiVuSC3KpdoLyjrV3j6LkBEDAUwfjLp3mbz9v9z5vE_65iJMFk9LqxQM6mWUxwhHovh4yz_V2m0fPTh_TQqnAU-GCqMomezaXEqZk_IMA0alZDK6qRPjDdYMsNDlpc4EaBVG9a7l2X0tgGYm0hxoBeaMciVcy5vjA_6Pyb-bIuJxWeIuzDx-rHSafv17Q6sLd8jl0IUcHZIPxOM_RppRlU_wWMRdrHRewswKao',
    alt: 'Shikargah Jangla Katan - Maroon and antique gold woven silk saree',
    shades: ['#7A1E24', '#2C1D21'],
    shadeLabels: ['Vintage Crimson', 'Dark Plum'],
    description: 'A sovereign court pattern reproducing the 18th-century Shikargah hunting scenes through gold zari jaal weaving. Reserved for imperial bridal trousseaus.'
  },
  {
    id: 'surajmukhi-tanchoi',
    name: 'Surajmukhi Tanchoi',
    tag: 'Monsoon 2026',
    tagClass: 'bg-[#9E772F] text-white border-gold/30',
    price: 29800,
    priceFormatted: '₹29,800',
    daysOnLoom: 25,
    weaveType: 'Satin Tanchoi',
    fabric: 'Tanchoi Silk',
    category: 'sarees',
    isBestseller: false,
    isNewArrival: true,
    occasion: 'Festive',
    technique: 'Tanchoi Satin',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCXoFLuG6qIbruULw3TZxtfhT5H7aC6A6H8pIfUL12vqpJ7tdadd0YsMQl91X_xKdomSyNVl7gDUC09j_1VcrITV1m_D_spno0xIBboWzrW5TdF5Q4kr1tm3hRsqrg5qKsSeltkXScrn5Phqwo6ra65BmrSW7MlUiaXiQ0NmBIodLEB0hwzTxRpBkpukKLMkFAQYOILdI5PhXAHGlA-8FlhrL-9vi4FExamYhEXcHM',
    alt: 'Surajmukhi Tanchoi - Warm ochre gold Tanchoi silk saree',
    shades: ['#BA7C28', '#D4AF37'],
    shadeLabels: ['Ochre Gold', 'Amber Sunshine'],
    description: 'Intricately patterned with miniature sunflower motifs in tonal silk wefts. Satin backed for velvet-smooth drape across long celebration hours.'
  },
  // Blouses Category
  {
    id: 'gulzar-silk-blouse',
    name: 'Gulzar Brocade Blouse',
    tag: 'Ready-Made Tailored',
    tagClass: 'bg-burgundy text-[#FAF4ED] border-gold/40',
    price: 6800,
    priceFormatted: '₹6,800',
    daysOnLoom: 12,
    weaveType: 'Katan Zari Brocade',
    fabric: 'Katan Silk',
    category: 'blouses',
    subCategory: 'ready-made',
    occasion: 'Wedding & Festive',
    technique: 'Tailored Silk Brocade',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCcVwiVuSC3KpdoLyjrV3j6LkBEDAUwfjLp3mbz9v9z5vE_65iJMFk9LqxQM6mWUxwhHovh4yz_V2m0fPTh_TQqnAU-GCqMomezaXEqZk_IMA0alZDK6qRPjDdYMsNDlpc4EaBVG9a7l2X0tgGYm0hxoBeaMciVcy5vjA_6Pyb-bIuJxWeIuzDx-rHSafv17Q6sLd8jl0IUcHZIPxOM_RppRlU_wWMRdrHRewswKao',
    alt: 'Gulzar Brocade Blouse - Rich crimson red and antique gold Banarasi tailored blouse',
    shades: ['#832729', '#172B4D', '#1E1917'],
    shadeLabels: ['Gulnar Crimson', 'Midnight Navy', 'Imperial Charcoal'],
    description: 'Precision-tailored sweetheart neck blouse hand-stitched in Banarasi katan silk brocade with pure cotton mulmul lining and hand-piped borders. Features 2-inch inner margin for size adjustments.'
  },
  {
    id: 'meenakari-blouse-piece',
    name: 'Meenakari Zari Piece (1m)',
    tag: 'Unstitched Cloth',
    tagClass: 'bg-white/90 backdrop-blur-sm text-burgundy border-gold/30',
    price: 3900,
    priceFormatted: '₹3,900',
    daysOnLoom: 9,
    weaveType: 'Meenakari Brocade',
    fabric: 'Katan Silk',
    category: 'blouses',
    subCategory: 'unstitched',
    occasion: 'Festive',
    technique: 'Meenakari Hand-Weave',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCXoFLuG6qIbruULw3TZxtfhT5H7aC6A6H8pIfUL12vqpJ7tdadd0YsMQl91X_xKdomSyNVl7gDUC09j_1VcrITV1m_D_spno0xIBboWzrW5TdF5Q4kr1tm3hRsqrg5qKsSeltkXScrn5Phqwo6ra65BmrSW7MlUiaXiQ0NmBIodLEB0hwzTxRpBkpukKLMkFAQYOILdI5PhXAHGlA-8FlhrL-9vi4FExamYhEXcHM',
    alt: 'Meenakari Zari Piece - Unstitched 1 meter handloom blouse cloth piece',
    shades: ['#BA7C28', '#7D2228'],
    shadeLabels: ['Saffron Gold', 'Deep Crimson'],
    description: '1 meter length of pure handloom Mulberry silk with woven Meenakari jewel motifs and grand elbow sleeve border strips. Ready for bespoke master tailoring.'
  },
  {
    id: 'chandrakala-sweetheart-blouse',
    name: 'Chandrakala Silk Blouse',
    tag: 'Ready-Made Tailored',
    tagClass: 'bg-white/90 backdrop-blur-sm text-charcoal border-gold/30',
    price: 7500,
    priceFormatted: '₹7,500',
    daysOnLoom: 14,
    weaveType: 'Tanchoi Satin',
    fabric: 'Tanchoi Silk',
    category: 'blouses',
    subCategory: 'ready-made',
    occasion: 'Wedding & Festive',
    technique: 'Satin Handloom',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuB0TQxTTpblDcnTbeS3-1XUI-GCgnJI82yX9MOl5SDC5iYkzDHR4I7pKXVRh_2HYlRC4hOV2CHuJCDTm2Ov2z27pvvmi0mXCj9vkqnXM42cq7rU8UEDB1SGbV-EZpdozqM72eXR0hkHKxiV30IWcmFTPaeQFbGRVTSJ-lksGMXmF63cp24MLoS-Xb37OTbOy-2iHiYE_Z4y44dFVEekcCeZ8kLNvvkZGIdQdhbmPf8',
    alt: 'Chandrakala Silk Blouse - Deep royal blue tailored Tanchoi blouse',
    shades: ['#172B4D', '#324F3F'],
    shadeLabels: ['Royal Navy', 'Emerald Green'],
    description: 'Sophisticated deep-cut back tailored blouse with handmade latkan dori ties and padded bust cups. Tailored from heirloom Tanchoi satin brocade.'
  },
  {
    id: 'kora-tissue-unstitched',
    name: 'Kora Tissue Cloth Piece (1.2m)',
    tag: 'Unstitched Cloth',
    tagClass: 'bg-[#9E772F] text-white border-gold/30',
    price: 4200,
    priceFormatted: '₹4,200',
    daysOnLoom: 8,
    weaveType: 'Kora Tissue Zari',
    fabric: 'Kora Organza',
    category: 'blouses',
    subCategory: 'unstitched',
    occasion: 'Festive',
    technique: 'Organza Weave',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBcaEcK77E_1uejGdSO7X_D4suj5r9B6ZUT5rKKBGwwUItGmw7YcSy7616o8xwojT54db2HEVoOL1fL_WKRvQtC6qU5XjYwT41dtuV5gP6HHyH0L064EBAs_wUYeJEIC4S4sJj124khEp-eIsmhCmGqF2Z7_tDhx4gnNNOQiuGHYRZdu7E9aklbbgC4qEQSSK81b7a_jWTvNq1PCOpccXGitTFOlK9OoUTH6Tr3gtw',
    alt: 'Kora Tissue Cloth Piece - Champagne and silver unstitched fabric',
    shades: ['#E2DDD5', '#DFBD78'],
    shadeLabels: ['Silver Champagne', 'Golden Ivory'],
    description: '1.2 meter unstitched tissue organza fabric piece woven with fine metallic threads. Ideal for sheer sleeve designs, boat neck patterns, or corset tops.'
  }
];


const CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-1',
    name: 'Radhika Singhania',
    location: 'New Delhi, India',
    product: 'Gulnar Tanchoi Satin Saree',
    date: 'February 2026',
    rating: 5,
    badge: 'Verified Bride · Anand Karaj Trousseau',
    category: 'bridal',
    quote: 'The weightlessness of the Tanchoi satin took my breath away. Wore this for my Anand Karaj ceremony in Delhi—every elder remarked that the gold zari jaal has the grace of real royal family heirlooms from seventy years ago. The complimentary fall and pico finishing was immaculate.',
    avatarInitials: 'RS'
  },
  {
    id: 'rev-2',
    name: 'Dr. Ananya Mukherjee',
    location: 'Kolkata, India',
    product: 'Neelambari Katan Silk Saree',
    date: 'January 2026',
    rating: 5,
    badge: 'Textile Historian & Collector',
    category: 'connoisseur',
    quote: 'Being an avid collector of authentic handloom silks, I inspect the kadhua lock on the reverse side immediately upon unboxing. Master Abdul Rehman’s guild has woven this with pure certified mulberry katan without a single floating thread. Absolute mastergrade craftsmanship.',
    avatarInitials: 'AM'
  },
  {
    id: 'rev-3',
    name: 'Pooja Chawla',
    location: 'Dubai, UAE',
    product: 'Kesar Kadhua Heirloom Saree',
    date: 'February 2026',
    rating: 5,
    badge: 'Verified Global Salon Client',
    category: 'international',
    quote: 'The virtual high-definition video salon consultation made choosing from abroad effortless. The curator showcased the antique gold zari against natural morning light. It arrived in Dubai within four days in the rigid gold-foiled trousseau chest, fragrant and pristine.',
    avatarInitials: 'PC'
  },
  {
    id: 'rev-4',
    name: 'Meera & Devanshi Kapur',
    location: 'Mumbai, India',
    product: 'Mehtab Organza Tissue & Brocade Blouse',
    date: 'January 2026',
    rating: 5,
    badge: 'Mother & Daughter Wedding Trousseau',
    category: 'bridal',
    quote: 'Ordered the Mehtab tissue organza for my daughter Devanshi’s reception along with a ready-made brocade blouse. The fit was bespoke and the organza draped with effortless grace without stiffness. EKAM has brought royal Banaras straight to our home.',
    avatarInitials: 'MK'
  }
];

export default function App() {
  const [currentPage, setCurrentPage] = useState<Page>('home');
  
  // Products state with LocalStorage persistence
  const [productsList, setProductsList] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('ekam_products_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return ALL_PRODUCTS;
  });

  const handleUpdateProducts = (updated: Product[]) => {
    setProductsList(updated);
    try {
      localStorage.setItem('ekam_products_v1', JSON.stringify(updated));
    } catch {}
  };

  // Reviews state with LocalStorage persistence
  const [reviewsList, setReviewsList] = useState<CustomerReview[]>(() => {
    try {
      const saved = localStorage.getItem('ekam_reviews_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return CUSTOMER_REVIEWS;
  });

  const handleUpdateReviews = (updated: CustomerReview[]) => {
    setReviewsList(updated);
    try {
      localStorage.setItem('ekam_reviews_v1', JSON.stringify(updated));
    } catch {}
  };

  // Filters for subpages
  const [fabricFilter, setFabricFilter] = useState<string>('all');
  const [techniqueFilter, setTechniqueFilter] = useState<string>('all');
  const [blouseTypeFilter, setBlouseTypeFilter] = useState<'all' | 'ready-made' | 'unstitched'>('all');
  
  // Selected shades for product cards
  const [selectedShades, setSelectedShades] = useState<{ [productId: string]: number }>({
    'gulnar-tanchoi': 0,
    'neelambari-katan': 0,
    'kesar-kadhua': 0,
    'mehtab-organza': 0,
    'shikargah-jangla': 0,
    'surajmukhi-tanchoi': 0,
    'gulzar-silk-blouse': 0,
    'meenakari-blouse-piece': 0,
    'chandrakala-sweetheart-blouse': 0,
    'kora-tissue-unstitched': 0,
  });

  // Trousseau Wishlist
  const [favorites, setFavorites] = useState<{ [id: string]: boolean }>({});
  
  // Cart state
  const [cart, setCart] = useState<CartItem[]>([
    {
      product: ALL_PRODUCTS[0], // Gulnar Tanchoi
      selectedShade: ALL_PRODUCTS[0].shades[0],
      quantity: 1,
    }
  ]);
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
  const [newReviewForm, setNewReviewForm] = useState({
    name: '',
    location: '',
    product: 'Gulnar Tanchoi Satin Saree',
    rating: 5,
    quote: '',
    category: 'bridal' as 'bridal' | 'connoisseur' | 'international'
  });

  // Modals
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isSalonModalOpen, setIsSalonModalOpen] = useState(false);
  const [isWeaverModalOpen, setIsWeaverModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');

  // Sync hash routing if desired
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash === 'new-arrivals') setCurrentPage('new-arrivals');
      else if (hash === 'sarees') setCurrentPage('sarees');
      else if (hash === 'blouses') setCurrentPage('blouses');
      else if (hash === 'admin') setCurrentPage('admin');
      else if (hash === 'home' || hash === '') setCurrentPage('home');
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const navigateTo = (page: Page) => {
    setCurrentPage(page);
    window.location.hash = page === 'home' ? '' : page;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Reset page specific filters
    setFabricFilter('all');
    setTechniqueFilter('all');
    setBlouseTypeFilter('all');
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Only show reviews that are approved/not hidden
  const visibleReviews = reviewsList.filter(r => r.status !== 'hidden');
  const filteredReviews = reviewFilter === 'all' 
    ? visibleReviews 
    : visibleReviews.filter(r => r.category === reviewFilter);

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReviewForm.name.trim() || !newReviewForm.quote.trim()) {
      triggerToast('Please complete your name and review story.');
      return;
    }
    const initials = newReviewForm.name
      .trim()
      .split(' ')
      .map(part => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'EK';

    const createdReview: CustomerReview = {
      id: `rev-${Date.now()}`,
      name: newReviewForm.name.trim(),
      location: newReviewForm.location.trim() || 'India',
      product: newReviewForm.product,
      date: 'Just now',
      rating: newReviewForm.rating,
      badge: 'Verified Heirloom Patron',
      category: newReviewForm.category,
      quote: newReviewForm.quote.trim(),
      avatarInitials: initials,
      status: 'approved'
    };

    handleUpdateReviews([createdReview, ...reviewsList]);
    setIsReviewModalOpen(false);
    setNewReviewForm({
      name: '',
      location: '',
      product: productsList[0]?.name || 'Gulnar Tanchoi Satin Saree',
      rating: 5,
      quote: '',
      category: 'bridal'
    });
    triggerToast('Thank you! Your heirloom review has been published.');
  };
      product: 'Gulnar Tanchoi Satin Saree',
      rating: 5,
      quote: '',
      category: 'bridal'
    });
    triggerToast('Thank you for sharing your heirloom story. Your review has been added to the archives!');
  };

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites(prev => {
      const next = !prev[id];
      triggerToast(next ? 'Saved to private trousseau shortlist' : 'Removed from trousseau shortlist');
      return { ...prev, [id]: next };
    });
  };

  const addToCart = (product: Product, shadeIndex: number = 0) => {
    setCart(prev => {
      const shade = product.shades[shadeIndex] || product.shades[0];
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
    triggerToast(`Added ${product.name} to trousseau`);
    setIsCartOpen(true);
  };

  const updateQuantity = (index: number, delta: number) => {
    setCart(prev => {
      const updated = [...prev];
      updated[index].quantity += delta;
      if (updated[index].quantity <= 0) {
        return updated.filter((_, i) => i !== index);
      }
      return updated;
    });
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const addOnsTotal = (includeUnderskirt ? 650 : 0) + (includeGiftBox ? 250 : 0);
  const finalTotal = cartSubtotal + addOnsTotal;

  // Filter products based on current view
  const bestsellersList = ALL_PRODUCTS.filter(p => p.isBestseller);

  const getPageProducts = () => {
    let list: Product[] = [];
    if (currentPage === 'new-arrivals') {
      list = ALL_PRODUCTS.filter(p => p.isNewArrival);
    } else if (currentPage === 'sarees') {
      list = ALL_PRODUCTS.filter(p => p.category === 'sarees');
    } else if (currentPage === 'blouses') {
      list = ALL_PRODUCTS.filter(p => p.category === 'blouses');
      if (blouseTypeFilter !== 'all') {
        list = list.filter(p => p.subCategory === blouseTypeFilter);
      }
    } else {
      // Home page: only bestseller section
      list = bestsellersList;
    }

    // Apply common filters
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p => 
        p.name.toLowerCase().includes(q) || 
        p.weaveType.toLowerCase().includes(q) || 
        p.technique.toLowerCase().includes(q) ||
        p.fabric.toLowerCase().includes(q)
      );
    }

    if (fabricFilter !== 'all') {
      list = list.filter(p => p.fabric.toLowerCase().includes(fabricFilter.toLowerCase()));
    }
    if (techniqueFilter !== 'all') {
      list = list.filter(p => p.technique.toLowerCase().includes(techniqueFilter.toLowerCase()));
    }

    return list;
  };

  const displayedProducts = getPageProducts();

  const runningAds = [
    { prefix: "VARANASI LOOMS ACTIVE", highlight: "THE MONSOON ARCHIVE 2026", action: () => navigateTo('new-arrivals') },
    { prefix: "COMPLIMENTARY WORLDWIDE DELIVERY", highlight: "ON ALL HEIRLOOM COMMISSIONS", action: () => setIsCartOpen(true) },
    { prefix: "BESPOKE FINISHING INCLUDED", highlight: "COMPLIMENTARY FALL & PICO", action: () => setIsCartOpen(true) },
    { prefix: "GEOGRAPHICAL INDICATION TAG", highlight: "CERTIFIED 100% PURE MULBERRY SILK", action: () => triggerToast("Certified Varanasi GI #VNS-2026 & Central Silk Board Mark #SM-9941") },
    { prefix: "PRIVATE COUTURE CONCIERGE", highlight: "BOOK VIRTUAL LOOM SALON", action: () => setIsSalonModalOpen(true) },
    { prefix: "TAILORED & UNSTITCHED", highlight: "NEW BROCADE BLOUSES COLLECTION", action: () => navigateTo('blouses') },
    { prefix: "DIRECT ARTISAN SOVEREIGNTY", highlight: "70% RETURNED TO MASTER GUILD", action: () => setIsWeaverModalOpen(true) },
  ];

  return (
    <div className="bg-oatmeal text-charcoal font-sans selection:bg-gold/30 selection:text-burgundy min-h-screen relative flex flex-col justify-between">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#2A0D11] text-[#FAF4ED] px-5 py-3 rounded-full text-xs font-medium tracking-[0.16em] uppercase border border-gold/40 shadow-2xl flex items-center gap-2 animate-fade-in">
          <span className="text-gold">✦</span>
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
                <span className="text-[8px] text-gold tracking-[0.3em] opacity-90 select-none">✦</span>
                <span className="font-normal font-sans tracking-[0.22em] text-[#EADCCE]">
                  {ad.prefix} &nbsp;·&nbsp; <span className="gold-luminous-text font-semibold">{ad.highlight}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
        {/* END: RunningAdsBanner */}

        {/* BEGIN: MainHeader */}
        <header className="w-full border-b border-gold/30 sticky top-0 bg-oatmeal/95 backdrop-blur-md z-40 transition-colors shadow-xs" data-purpose="site-navigation">
          <div className="border-b border-gold/20">
            <div className="max-w-[1400px] mx-auto px-6 lg:px-12 py-2.5 sm:py-3 flex items-center justify-between">
              {/* Left Zone: The Art of Banaras */}
              <div className="flex-1 flex items-center gap-2">
                <span className="text-gold text-[9px]">✦</span>
                <span className="gold-metallic-text font-serif italic text-xs sm:text-[14px] tracking-wide font-medium">The Art of Banaras</span>
              </div>
              
              {/* Center Zone: Prominent EKAM Wordmark in classic black */}
              <div className="flex-shrink-0 text-center px-4">
                <button 
                  onClick={() => navigateTo('home')}
                  className="font-serif text-3xl sm:text-4xl md:text-[42px] tracking-[0.45em] uppercase text-black hover:text-[#8E6C29] transition-colors inline-block pl-3 leading-none cursor-pointer"
                >
                  EKAM
                </button>
              </div>

              {/* Right Zone: Search & Trousseau Bag with Gold Accents */}
              <div className="flex-1 flex items-center justify-end space-x-6 sm:space-x-7 text-[10px] sm:text-[10.5px] tracking-[0.18em] uppercase font-medium text-charcoal/80">
                <button 
                  onClick={() => setIsSearchOpen(!isSearchOpen)}
                  aria-label="Search Archive" 
                  className="hover:text-gold-dark transition-colors flex items-center gap-1.5 group py-1 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5 stroke-[1.5] group-hover:scale-110 group-hover:text-gold-dark transition-transform" />
                  <span className="hidden sm:inline text-[9.5px] tracking-[0.18em]">Search</span>
                </button>
                <button 
                  onClick={() => setIsCartOpen(true)}
                  className="flex items-center gap-2 group py-1 cursor-pointer" 
                  aria-label="Open Trousseau Bag"
                >
                  <ShoppingBag className="w-3.5 h-3.5 stroke-[1.5] group-hover:text-gold-dark transition-colors" />
                  <span className="hover:text-gold-dark transition-colors text-[9.5px] tracking-[0.18em] hidden sm:inline">Trousseau</span>
                  <span className="bg-burgundy text-gold-light text-[8.5px] font-sans font-medium px-2 py-0.5 rounded-full inline-flex items-center justify-center min-w-[18px] border border-gold/50 shadow-xs">
                    {cartCount}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Search Bar Drawer */}
          {isSearchOpen && (
            <div className="border-b border-gold/30 bg-oatmeal px-6 py-2.5 animate-fade-in shadow-inner">
              <div className="max-w-[700px] mx-auto flex items-center gap-3">
                <Search className="w-4 h-4 text-gold-dark" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by weave, shade, fabric (e.g. Katan, Tanchoi, Indigo, Organza, Blouse)..."
                  className="flex-1 bg-transparent text-xs tracking-wider border-0 focus:ring-0 focus:outline-none placeholder:text-charcoal/40 font-sans"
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
          <nav className="max-w-[1400px] mx-auto px-6 lg:px-12">
            <div className="flex items-center justify-center space-x-10 sm:space-x-14 py-2 sm:py-2.5 text-[10px] sm:text-[10.5px] tracking-[0.22em] uppercase font-medium text-charcoal/80">
              <button 
                onClick={() => navigateTo('home')}
                className={`transition-colors duration-200 py-0.5 border-b-2 cursor-pointer ${currentPage === 'home' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                Home
              </button>
              <button 
                onClick={() => navigateTo('new-arrivals')}
                className={`transition-colors duration-200 py-0.5 border-b-2 cursor-pointer ${currentPage === 'new-arrivals' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                New Arrivals
              </button>
              <button 
                onClick={() => navigateTo('sarees')}
                className={`transition-colors duration-200 py-0.5 border-b-2 flex items-center gap-1.5 cursor-pointer ${currentPage === 'sarees' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                <span>Sarees</span>
                <ChevronDown className="w-2.5 h-2.5 opacity-60" />
              </button>
              <button 
                onClick={() => navigateTo('blouses')}
                className={`transition-colors duration-200 py-0.5 border-b-2 flex items-center gap-1.5 cursor-pointer ${currentPage === 'blouses' ? 'border-gold text-burgundy font-semibold' : 'border-transparent hover:text-burgundy hover:border-gold/40'}`}
              >
                <span>Blouses</span>
                <ChevronDown className="w-2.5 h-2.5 opacity-60" />
              </button>
            </div>
          </nav>
        </header>
        {/* END: MainHeader */}

        {/* -------------------- VIEW 1: HOME PAGE (ONLY BESTSELLERS DISPLAYED) -------------------- */}
        {currentPage === 'home' && (
          <>
            {/* BEGIN: HeroSection */}
            <section className="relative overflow-hidden pt-4 pb-6 sm:pt-5 sm:pb-7 lg:pt-5 lg:pb-7 border-b border-gold/30" data-purpose="hero-banner">
              <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  {/* Left Column: Editorial Manifesto & CTAs (Cols 1-7) */}
                  <div className="lg:col-span-7 flex flex-col justify-center pr-0 lg:pr-4" data-purpose="hero-copy">
                    <div className="flex items-center gap-3 text-burgundy text-[9px] sm:text-[9.5px] tracking-[0.28em] font-medium uppercase mb-3.5 sm:mb-4">
                      <span className="w-10 h-[1.5px] bg-gradient-to-r from-gold to-gold-light"></span>
                      <span className="text-gold-dark font-sans tracking-[0.3em] font-semibold">HAUTE COUTURE HANDLOOM &nbsp;·&nbsp; MONSOON 2026</span>
                    </div>
                    <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl lg:text-[68px] xl:text-[76px] leading-[0.96] text-[#241718] font-normal tracking-tight mb-4 sm:mb-5">
                      Woven slowly,<br />
                      <span className="font-serif italic font-light gold-metallic-text">worn forever.</span>
                    </h1>
                    <p className="text-charcoal/70 text-xs sm:text-[14px] lg:text-[15px] max-w-xl font-light leading-relaxed mb-5 sm:mb-6">
                      Authentic Banarasi brocades and whisper-soft Tanchoi silks, created across 212 heritage pit-looms in Varanasi. Each weave is a sovereign heirloom, traceable to the master weaver's thumbprint.
                    </p>
                    <div className="flex flex-wrap items-center gap-3.5 sm:gap-4 mb-6 sm:mb-7">
                      <button 
                        onClick={() => navigateTo('sarees')}
                        className="inline-flex items-center justify-center gap-2.5 px-7 sm:px-8 py-3 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-[10px] sm:text-[10.5px] font-medium tracking-[0.2em] uppercase transition-all duration-300 shadow-[0_4px_20px_rgba(197,155,75,0.25)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.4)] border border-gold/50 hover:border-gold group cursor-pointer" 
                      >
                        <span>Explore Collection</span>
                        <span className="transition-transform group-hover:translate-x-1.5 text-gold-light font-bold">⟶</span>
                      </button>
                      <button 
                        onClick={() => setIsWeaverModalOpen(true)}
                        className="inline-flex items-center justify-center px-6 sm:px-7 py-3 text-[10px] sm:text-[10.5px] font-medium tracking-[0.2em] uppercase text-charcoal hover:text-burgundy border border-gold/40 hover:border-gold bg-white/40 rounded-full transition-all cursor-pointer shadow-2xs"
                      >
                        The Weaver Guild
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-5 pt-4 sm:pt-5 border-t border-gold/30 max-w-lg" data-purpose="provenance-metrics">
                      <div>
                        <p className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight leading-none mb-1 flex items-baseline gap-1">
                          <span className="gold-metallic-text font-serif">212</span> <span className="text-[12px] text-gold-dark font-sans font-light">looms</span>
                        </p>
                        <p className="text-[9px] sm:text-[10px] text-charcoal/60 tracking-[0.16em] uppercase leading-tight font-sans">Master Guild Looms</p>
                      </div>
                      <div>
                        <p className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight leading-none mb-1 flex items-baseline gap-1">
                          <span className="gold-metallic-text font-serif">21</span> <span className="text-[12px] text-gold-dark font-sans font-light">days</span>
                        </p>
                        <p className="text-[9px] sm:text-[10px] text-charcoal/60 tracking-[0.16em] uppercase leading-tight font-sans">Days of Hand-Jacquard</p>
                      </div>
                      <div>
                        <p className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight leading-none mb-1 flex items-baseline gap-1">
                          <span className="gold-metallic-text font-serif">70%</span> <span className="text-[10px] text-gold-dark font-sans font-light">direct</span>
                        </p>
                        <p className="text-[9px] sm:text-[10px] text-charcoal/60 tracking-[0.16em] uppercase leading-tight font-sans">Direct Artisan Sovereign</p>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Hero Visual Arch Artwork + Artisan Card (Cols 8-12) */}
                  <div className="lg:col-span-5 relative flex justify-center items-center" data-purpose="hero-artwork-composition">
                    <div className="relative w-full max-w-[340px] sm:max-w-[380px] lg:max-w-[400px] h-[400px] sm:h-[450px] lg:h-[480px] arch-mask overflow-hidden shadow-[0_20px_50px_rgba(197,155,75,0.22)] bg-[#7C2224] border-4 border-[#DFC694] flex flex-col justify-end ring-2 ring-gold/40 ring-offset-4 ring-offset-oatmeal">
                      <img 
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuCcVwiVuSC3KpdoLyjrV3j6LkBEDAUwfjLp3mbz9v9z5vE_65iJMFk9LqxQM6mWUxwhHovh4yz_V2m0fPTh_TQqnAU-GCqMomezaXEqZk_IMA0alZDK6qRPjDdYMsNDlpc4EaBVG9a7l2X0tgGYm0hxoBeaMciVcy5vjA_6Pyb-bIuJxWeIuzDx-rHSafv17Q6sLd8jl0IUcHZIPxOM_RppRlU_wWMRdrHRewswKao" 
                        alt="Editorial haute couture portrait of a graceful Indian woman model wearing a rich deep crimson red and maroon Banarasi silk saree" 
                        className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-700 hover:scale-105"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/assets/aistudio/screen_f538f881.png';
                        }}
                      />
                      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 via-black/15 to-transparent pointer-events-none"></div>
                      <div className="absolute top-6 left-1/2 -translate-x-1/2 text-center text-[8px] sm:text-[8.5px] tracking-[0.32em] uppercase bg-burgundy-900/90 backdrop-blur-md px-4 py-1.5 rounded-full border border-gold/60 shadow-lg flex items-center gap-1.5 whitespace-nowrap">
                        <span className="text-[7px] text-gold">✦</span>
                        <span className="gold-luminous-text font-semibold">KORA ARCHIVE · SHIKARGAH KATAN</span>
                        <span className="text-[7px] text-gold">✦</span>
                      </div>
                    </div>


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
                    <span className="text-[9px] text-gold">✦</span>
                    <span className="text-[10px] tracking-[0.3em] uppercase text-gold-dark font-medium font-sans">
                      THE TIMELESS EDITIONS
                    </span>
                  </div>
                  <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#241718] font-normal">
                    Bestsellers from <span className="italic gold-metallic-text font-serif font-light">the heritage loom</span>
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

              {/* 4 Bestseller Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7 lg:gap-8">
                {bestsellersList.map((product) => {
                  const currentShadeIndex = selectedShades[product.id] || 0;
                  const isFav = !!favorites[product.id];

                  return (
                    <article 
                      key={product.id} 
                      className="group flex flex-col cursor-pointer" 
                      onClick={() => setQuickViewProduct(product)}
                    >
                      <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#ECE4D8] p-5 flex flex-col justify-between border border-gold/30 shadow-sm transition-all duration-300 group-hover:shadow-[0_12px_32px_rgba(197,155,75,0.22)] group-hover:border-gold/60">
                        <div className="flex justify-between items-start z-10">
                          <span className={`text-[9px] tracking-[0.2em] font-semibold uppercase px-3 py-1 rounded-full border shadow-xs ${product.tagClass}`}>
                            {product.tag}
                          </span>
                          <button 
                            onClick={(e) => toggleFavorite(product.id, e)}
                            aria-label="Add to trousseau" 
                            className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-charcoal/70 hover:text-burgundy transition-colors border border-gold/20 cursor-pointer"
                          >
                            <Heart className={`w-3.5 h-3.5 transition-colors ${isFav ? 'fill-burgundy text-burgundy' : ''}`} />
                          </button>
                        </div>

                        <div className="absolute inset-0 overflow-hidden">
                          <img 
                            src={product.image} 
                            alt={product.alt} 
                            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105" 
                          />
                          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/60 to-transparent pointer-events-none"></div>
                        </div>

                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                          <span className="px-5 py-2.5 rounded-full bg-white/95 text-burgundy text-[10px] tracking-[0.22em] uppercase font-semibold border border-gold/50 shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform">
                            Examine Weave
                          </span>
                        </div>

                        <div className="z-10 flex items-center justify-between text-[10px] text-white pt-2.5 font-sans tracking-wide">
                          <span className="bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                            {product.daysOnLoom} days on loom
                          </span>
                          <span className="font-medium text-gold-light tracking-widest uppercase bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                            {product.weaveType}
                          </span>
                        </div>
                      </div>

                      <div className="pt-4 flex flex-col">
                        <div className="flex items-baseline justify-between mb-1">
                          <h3 className="font-serif text-xl text-charcoal font-normal group-hover:text-burgundy transition-colors">
                            {product.name}
                          </h3>
                          <span className="font-serif text-lg font-medium gold-metallic-text">
                            {product.priceFormatted}
                          </span>
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[11px] text-charcoal/50 font-sans tracking-wide">
                            GI Certified · {product.shades.length} shades
                          </span>
                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {product.shades.map((hex, sIdx) => (
                              <button
                                key={hex}
                                onClick={() => setSelectedShades(prev => ({ ...prev, [product.id]: sIdx }))}
                                title={product.shadeLabels[sIdx]}
                                className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer ${currentShadeIndex === sIdx ? 'border-2 border-gold/70 scale-110 shadow-xs' : 'border border-white shadow-xs'}`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Category Quick Routes Cards with Gold Trim */}
              <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 pt-10 border-t border-gold/30">
                <div 
                  onClick={() => navigateTo('new-arrivals')}
                  className="p-6 rounded-2xl bg-white/70 border border-gold/30 hover:border-gold transition-all cursor-pointer group hover:shadow-[0_8px_30px_rgba(197,155,75,0.18)]"
                >
                  <span className="text-[9px] uppercase tracking-[0.24em] text-gold-dark font-semibold block mb-2">NEW OFF THE LOOM</span>
                  <h4 className="font-serif text-2xl text-charcoal group-hover:text-burgundy transition-colors mb-2">
                    The <span className="gold-metallic-text italic font-serif">Monsoon 2026</span> Archive
                  </h4>
                  <p className="text-xs text-charcoal/70 leading-relaxed mb-4">Discover newly cut tissue organzas and hand-spun Tanchois just arrived from Varanasi.</p>
                  <span className="text-xs uppercase tracking-widest text-burgundy font-medium flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                    Explore New Arrivals <span className="text-gold">⟶</span>
                  </span>
                </div>

                <div 
                  onClick={() => navigateTo('sarees')}
                  className="p-6 rounded-2xl bg-white/70 border border-gold/30 hover:border-gold transition-all cursor-pointer group hover:shadow-[0_8px_30px_rgba(197,155,75,0.18)]"
                >
                  <span className="text-[9px] uppercase tracking-[0.24em] text-gold-dark font-semibold block mb-2">PURE SILK HERITAGE</span>
                  <h4 className="font-serif text-2xl text-charcoal group-hover:text-burgundy transition-colors mb-2">
                    The Sovereign <span className="gold-metallic-text italic font-serif">Sarees</span> Vault
                  </h4>
                  <p className="text-xs text-charcoal/70 leading-relaxed mb-4">Over 200 certified Mulberry silk weaves across Katan, Kadhua, Tanchoi, and Jangla.</p>
                  <span className="text-xs uppercase tracking-widest text-burgundy font-medium flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                    Explore All Sarees <span className="text-gold">⟶</span>
                  </span>
                </div>

                <div 
                  onClick={() => navigateTo('blouses')}
                  className="p-6 rounded-2xl bg-white/70 border border-gold/30 hover:border-gold transition-all cursor-pointer group hover:shadow-[0_8px_30px_rgba(197,155,75,0.18)]"
                >
                  <span className="text-[9px] uppercase tracking-[0.24em] text-gold-dark font-semibold block mb-2">COUTURE TAILORING</span>
                  <h4 className="font-serif text-2xl text-charcoal group-hover:text-burgundy transition-colors mb-2">
                    Ready-Made &amp; <span className="gold-metallic-text italic font-serif">Blouse</span> Fabrics
                  </h4>
                  <p className="text-xs text-charcoal/70 leading-relaxed mb-4">Precision-tailored brocade blouses with hand piping and 1m unstitched cloth pieces.</p>
                  <span className="text-xs uppercase tracking-widest text-burgundy font-medium flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                    Explore Blouses <span className="text-gold">⟶</span>
                  </span>
                </div>
              </div>
            </section>
            {/* END: BestsellerSection */}

            {/* ==================== CUSTOMER REVIEWS & HEIRLOOM DIARIES SECTION ==================== */}
            <section data-purpose="customer-reviews-section" className="py-20 lg:py-24 border-t border-gold/30 bg-gradient-to-b from-[#FAF7F2] via-white/80 to-[#FAF7F2] relative overflow-hidden">
              {/* Decorative subtle ambient gold glow */}
              <div className="absolute top-0 right-1/4 w-96 h-96 bg-gold/5 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-burgundy/5 rounded-full blur-3xl pointer-events-none" />

              <div className="max-w-[1400px] mx-auto px-6 lg:px-12 relative z-10">
                {/* Section Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-12">
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-gold text-xs">✦</span>
                      <span className="text-[10px] tracking-[0.3em] uppercase text-gold-dark font-sans font-semibold">
                        PATRON PRAISE &amp; HEIRLOOM DIARIES
                      </span>
                      <span className="text-gold text-xs">✦</span>
                    </div>
                    <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-charcoal font-normal tracking-tight leading-tight">
                      Cherished in trousseaus, <br className="hidden sm:inline" />
                      <span className="italic gold-metallic-text font-serif font-light">treasured for generations</span>
                    </h2>
                    <p className="mt-4 text-xs sm:text-sm text-charcoal/70 leading-relaxed font-light max-w-xl">
                      From intimate Anand Karaj ceremonies to royal reception drapes and global collectors, read authentic reflections from patrons who wear pure certified Banaras pit-loom weaves.
                    </p>
                  </div>

                  {/* Trust badge & CTA */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-5 rounded-2xl bg-white/95 border border-gold/40 shadow-[0_10px_30px_rgba(197,155,75,0.12)]">
                    <div className="border-r border-gold/30 pr-5">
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
                        1,480+ Handloom Diaries
                      </span>
                    </div>
                    <button
                      onClick={() => setIsReviewModalOpen(true)}
                      className="px-5 py-3 rounded-full bg-burgundy hover:bg-[#581720] text-[#FAF6F0] text-xs uppercase tracking-widest font-medium transition-all shadow-md hover:shadow-lg border border-gold/40 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <span>Share Your Story</span>
                      <ArrowRight className="w-3.5 h-3.5 text-gold-light" />
                    </button>
                  </div>
                </div>

                {/* Category Filters for Reviews */}
                <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-none mb-10 border-b border-gold/20">
                  {[
                    { id: 'all', label: 'All Heirloom Diaries' },
                    { id: 'bridal', label: 'Bridal Trousseaus' },
                    { id: 'connoisseur', label: 'Textile Historians & Connoisseurs' },
                    { id: 'international', label: 'Global Diaspora Clients' },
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

                {/* Reviews Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
                  {filteredReviews.map((rev) => (
                    <article 
                      key={rev.id} 
                      className="p-7 rounded-3xl bg-white/95 border border-gold/35 shadow-[0_4px_25px_rgba(0,0,0,0.03)] hover:border-gold hover:shadow-[0_12px_35px_rgba(197,155,75,0.16)] transition-all flex flex-col justify-between relative group"
                    >
                      {/* Quote icon watermark in corner */}
                      <div className="absolute top-6 right-6 text-gold/15 group-hover:text-gold/25 transition-colors pointer-events-none">
                        <Quote className="w-10 h-10 rotate-180" />
                      </div>

                      <div>
                        {/* Rating & Badge */}
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                          <div className="flex items-center gap-1">
                            {[...Array(rev.rating)].map((_, i) => (
                              <Star key={i} className="w-3.5 h-3.5 fill-gold text-gold" />
                            ))}
                          </div>
                          <span className="text-[10px] tracking-wider uppercase font-semibold text-gold-dark bg-gold/10 px-3 py-1 rounded-full border border-gold/30 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3 h-3 text-gold-dark" />
                            {rev.badge}
                          </span>
                        </div>

                        {/* Quote Text */}
                        <blockquote className="font-serif text-base sm:text-lg text-charcoal/90 leading-relaxed font-normal mb-6 italic">
                          "{rev.quote}"
                        </blockquote>
                      </div>

                      {/* Footer with Product Purchased & Author Info */}
                      <div className="pt-5 border-t border-gold/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-burgundy text-[#FAF6F0] flex items-center justify-center font-serif text-sm border border-gold/50 shadow-xs">
                            {rev.avatarInitials}
                          </div>
                          <div>
                            <h4 className="font-serif text-base text-charcoal font-medium leading-tight">
                              {rev.name}
                            </h4>
                            <p className="text-[11px] text-charcoal/50 font-sans tracking-wide">
                              {rev.location} · {rev.date}
                            </p>
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <span className="text-[9px] uppercase tracking-wider text-charcoal/40 block font-sans">
                            Heirloom Weave
                          </span>
                          <span className="text-xs font-serif text-burgundy font-medium group-hover:text-gold-dark transition-colors">
                            {rev.product}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Trust Metrics Bar */}
                <div className="mt-14 p-6 rounded-2xl bg-white/70 border border-gold/30 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                  <div className="p-2">
                    <span className="text-gold text-xs block mb-1">✦ 100% ✦</span>
                    <h5 className="font-serif text-sm sm:text-base text-charcoal font-medium">Silk Mark Certified</h5>
                    <p className="text-[10px] text-charcoal/60 mt-0.5">Government accredited pure Mulberry silk</p>
                  </div>
                  <div className="p-2 border-l border-gold/20">
                    <span className="text-gold text-xs block mb-1">✦ 1948 ✦</span>
                    <h5 className="font-serif text-sm sm:text-base text-charcoal font-medium">Varanasi Pit-Looms</h5>
                    <p className="text-[10px] text-charcoal/60 mt-0.5">70+ years of guild-master lineage</p>
                  </div>
                  <div className="p-2 border-l-0 md:border-l border-gold/20">
                    <span className="text-gold text-xs block mb-1">✦ COMPLIMENTARY ✦</span>
                    <h5 className="font-serif text-sm sm:text-base text-charcoal font-medium">Fall, Pico &amp; Underskirt</h5>
                    <p className="text-[10px] text-charcoal/60 mt-0.5">Ready to drape right out of the royal chest</p>
                  </div>
                  <div className="p-2 border-l border-gold/20">
                    <span className="text-gold text-xs block mb-1">✦ WORLDWIDE ✦</span>
                    <h5 className="font-serif text-sm sm:text-base text-charcoal font-medium">DHL Insured Express</h5>
                    <p className="text-[10px] text-charcoal/60 mt-0.5">Safe delivery in rigid trousseau chests</p>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* -------------------- VIEW 2: DEDICATED NEW ARRIVALS PAGE -------------------- */}
        {currentPage === 'new-arrivals' && (
          <section className="py-10 lg:py-16 max-w-[1400px] mx-auto px-6 lg:px-12 animate-fade-in">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-charcoal/60 mb-6">
              <button onClick={() => navigateTo('home')} className="hover:text-burgundy transition-colors cursor-pointer">Home</button>
              <ChevronRight className="w-3 h-3 opacity-40" />
              <span className="text-burgundy font-medium">New Arrivals</span>
            </div>

            {/* Page Header */}
            <div className="border-b border-gold/30 pb-8 mb-10">
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#241718] font-normal mb-4">
                New Arrivals <span className="italic gold-metallic-text font-serif font-light">Archive</span>
              </h1>
              <p className="text-charcoal/70 text-sm max-w-2xl leading-relaxed font-light">
                Every month, master weavers across Madanpura and Lohta complete a select run of sovereign pieces. Here are the latest handloom textiles certified with the official GI #VNS-2026 stamp.
              </p>
            </div>

            {/* Sub-Filters with Gold Accents */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-10 pb-4 border-b border-gold/20 text-xs tracking-[0.16em] uppercase text-charcoal/70">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-burgundy mr-1">Filter Fabric:</span>
                {['all', 'Katan Silk', 'Tanchoi Silk', 'Kora Organza'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFabricFilter(f === 'all' ? 'all' : f)}
                    className={`px-4 py-1.5 rounded-full border transition-all cursor-pointer ${fabricFilter.toLowerCase() === f.toLowerCase() ? 'bg-burgundy text-[#FAF6F0] border-gold/60 shadow-xs' : 'bg-white/80 border-gold/30 hover:border-gold hover:text-burgundy'}`}
                  >
                    {f === 'all' ? 'All Weaves' : f}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-charcoal/60">
                {displayedProducts.length} NEW PIECES AVAILABLE
              </span>
            </div>

            {/* Product Grid with Gold Bordering */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7 lg:gap-8">
              {displayedProducts.map((product) => {
                const currentShadeIndex = selectedShades[product.id] || 0;
                const isFav = !!favorites[product.id];
                return (
                  <article key={product.id} className="group flex flex-col cursor-pointer" onClick={() => setQuickViewProduct(product)}>
                    <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#ECE4D8] p-5 flex flex-col justify-between border border-gold/30 shadow-sm transition-all duration-300 group-hover:shadow-[0_12px_32px_rgba(197,155,75,0.22)] group-hover:border-gold/60">
                      <div className="flex justify-between items-start z-10">
                        <span className={`text-[9px] tracking-[0.2em] font-semibold uppercase px-3 py-1 rounded-full border shadow-xs ${product.tagClass}`}>
                          {product.tag}
                        </span>
                        <button onClick={(e) => toggleFavorite(product.id, e)} className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-charcoal/70 hover:text-burgundy transition-colors border border-gold/20 cursor-pointer">
                          <Heart className={`w-3.5 h-3.5 transition-colors ${isFav ? 'fill-burgundy text-burgundy' : ''}`} />
                        </button>
                      </div>
                      <div className="absolute inset-0 overflow-hidden">
                        <img src={product.image} alt={product.alt} className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
                        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/60 to-transparent pointer-events-none"></div>
                      </div>
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                        <span className="px-5 py-2.5 rounded-full bg-white/95 text-burgundy text-[10px] tracking-[0.22em] uppercase font-semibold border border-gold/50 shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform">
                          Examine Weave
                        </span>
                      </div>
                      <div className="z-10 flex items-center justify-between text-[10px] text-white pt-2.5 font-sans tracking-wide">
                        <span className="bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">{product.daysOnLoom} days on loom</span>
                        <span className="font-medium text-gold-light tracking-widest uppercase bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">{product.weaveType}</span>
                      </div>
                    </div>
                    <div className="pt-4 flex flex-col">
                      <div className="flex items-baseline justify-between mb-1">
                        <h3 className="font-serif text-xl text-charcoal font-normal group-hover:text-burgundy transition-colors">{product.name}</h3>
                        <span className="font-serif text-lg font-medium gold-metallic-text">{product.priceFormatted}</span>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[11px] text-charcoal/50 font-sans tracking-wide">GI Certified · {product.shades.length} shades</span>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {product.shades.map((hex, sIdx) => (
                            <button key={hex} onClick={() => setSelectedShades(prev => ({ ...prev, [product.id]: sIdx }))} className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer ${currentShadeIndex === sIdx ? 'border-2 border-gold/70 scale-110 shadow-xs' : 'border border-white shadow-xs'}`} style={{ backgroundColor: hex }} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* -------------------- VIEW 3: DEDICATED SAREES PAGE -------------------- */}
        {currentPage === 'sarees' && (
          <section className="py-10 lg:py-16 max-w-[1400px] mx-auto px-6 lg:px-12 animate-fade-in">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-charcoal/60 mb-6">
              <button onClick={() => navigateTo('home')} className="hover:text-burgundy transition-colors cursor-pointer">Home</button>
              <ChevronRight className="w-3 h-3 opacity-40" />
              <span className="text-burgundy font-medium">All Sarees</span>
            </div>

            {/* Page Header */}
            <div className="border-b border-gold/30 pb-8 mb-10">
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#241718] font-normal mb-4">
                The Sovereign <span className="italic gold-metallic-text font-serif font-light">Sarees Collection</span>
              </h1>
              <p className="text-charcoal/70 text-sm max-w-2xl leading-relaxed font-light">
                Each saree in our salon is created with hand-drawn naksha graph cards and tested pure zari threads. Designed to be treasured across family generations.
              </p>
            </div>

            {/* Saree Refine Bar with Gold Accents */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-10 pb-4 border-b border-gold/20 text-xs tracking-[0.16em] uppercase text-charcoal/70">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-burgundy mr-1">Weave Type:</span>
                {['all', 'Katan', 'Tanchoi', 'Organza'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFabricFilter(f === 'all' ? 'all' : f)}
                    className={`px-4 py-1.5 rounded-full border transition-all cursor-pointer ${fabricFilter.toLowerCase() === f.toLowerCase() ? 'bg-burgundy text-[#FAF6F0] border-gold/60 shadow-xs' : 'bg-white/80 border-gold/30 hover:border-gold hover:text-burgundy'}`}
                  >
                    {f === 'all' ? 'All Weaves' : f}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-charcoal/60">
                {displayedProducts.length} HEIRLOOM SAREES LISTED
              </span>
            </div>

            {/* Product Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7 lg:gap-8">
              {displayedProducts.map((product) => {
                const currentShadeIndex = selectedShades[product.id] || 0;
                const isFav = !!favorites[product.id];
                return (
                  <article key={product.id} className="group flex flex-col cursor-pointer" onClick={() => setQuickViewProduct(product)}>
                    <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#ECE4D8] p-5 flex flex-col justify-between border border-gold/30 shadow-sm transition-all duration-300 group-hover:shadow-[0_12px_32px_rgba(197,155,75,0.22)] group-hover:border-gold/60">
                      <div className="flex justify-between items-start z-10">
                        <span className={`text-[9px] tracking-[0.2em] font-semibold uppercase px-3 py-1 rounded-full border shadow-xs ${product.tagClass}`}>
                          {product.tag}
                        </span>
                        <button onClick={(e) => toggleFavorite(product.id, e)} className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-charcoal/70 hover:text-burgundy transition-colors border border-gold/20 cursor-pointer">
                          <Heart className={`w-3.5 h-3.5 transition-colors ${isFav ? 'fill-burgundy text-burgundy' : ''}`} />
                        </button>
                      </div>
                      <div className="absolute inset-0 overflow-hidden">
                        <img src={product.image} alt={product.alt} className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
                        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/60 to-transparent pointer-events-none"></div>
                      </div>
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                        <span className="px-5 py-2.5 rounded-full bg-white/95 text-burgundy text-[10px] tracking-[0.22em] uppercase font-semibold border border-gold/50 shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform">
                          Examine Weave
                        </span>
                      </div>
                      <div className="z-10 flex items-center justify-between text-[10px] text-white pt-2.5 font-sans tracking-wide">
                        <span className="bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">{product.daysOnLoom} days on loom</span>
                        <span className="font-medium text-gold-light tracking-widest uppercase bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">{product.weaveType}</span>
                      </div>
                    </div>
                    <div className="pt-4 flex flex-col">
                      <div className="flex items-baseline justify-between mb-1">
                        <h3 className="font-serif text-xl text-charcoal font-normal group-hover:text-burgundy transition-colors">{product.name}</h3>
                        <span className="font-serif text-lg font-medium gold-metallic-text">{product.priceFormatted}</span>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[11px] text-charcoal/50 font-sans tracking-wide">GI Certified · {product.shades.length} shades</span>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {product.shades.map((hex, sIdx) => (
                            <button key={hex} onClick={() => setSelectedShades(prev => ({ ...prev, [product.id]: sIdx }))} className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer ${currentShadeIndex === sIdx ? 'border-2 border-gold/70 scale-110 shadow-xs' : 'border border-white shadow-xs'}`} style={{ backgroundColor: hex }} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* -------------------- VIEW 4: DEDICATED BLOUSES PAGE -------------------- */}
        {currentPage === 'blouses' && (
          <section className="py-10 lg:py-16 max-w-[1400px] mx-auto px-6 lg:px-12 animate-fade-in">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-charcoal/60 mb-6">
              <button onClick={() => navigateTo('home')} className="hover:text-burgundy transition-colors cursor-pointer">Home</button>
              <ChevronRight className="w-3 h-3 opacity-40" />
              <span className="text-burgundy font-medium">Blouses</span>
            </div>

            {/* Page Header */}
            <div className="border-b border-gold/30 pb-8 mb-10">
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#241718] font-normal mb-4">
                Blouses <span className="italic gold-metallic-text font-serif font-light">&amp; Fabrics</span>
              </h1>
              <p className="text-charcoal/70 text-sm max-w-2xl leading-relaxed font-light">
                Tailored with pure mulmul linings and generous seam allowances, or selected as raw unstitched cloth pieces for custom designer ateliers.
              </p>
            </div>

            {/* Blouses Category Filter Bar with Gold Styling */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-10 pb-4 border-b border-gold/20 text-xs tracking-[0.16em] uppercase text-charcoal/70">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => setBlouseTypeFilter('all')}
                  className={`px-5 py-2 rounded-full border transition-all cursor-pointer ${blouseTypeFilter === 'all' ? 'bg-burgundy text-[#FAF6F0] border-gold/60 shadow-xs' : 'bg-white/80 border-gold/30 hover:border-gold hover:text-burgundy'}`}
                >
                  All Blouses
                </button>
                <button
                  onClick={() => setBlouseTypeFilter('ready-made')}
                  className={`px-5 py-2 rounded-full border transition-all cursor-pointer ${blouseTypeFilter === 'ready-made' ? 'bg-burgundy text-[#FAF6F0] border-gold/60 shadow-xs' : 'bg-white/80 border-gold/30 hover:border-gold hover:text-burgundy'}`}
                >
                  Ready-Made Tailored
                </button>
                <button
                  onClick={() => setBlouseTypeFilter('unstitched')}
                  className={`px-5 py-2 rounded-full border transition-all cursor-pointer ${blouseTypeFilter === 'unstitched' ? 'bg-burgundy text-[#FAF6F0] border-gold/60 shadow-xs' : 'bg-white/80 border-gold/30 hover:border-gold hover:text-burgundy'}`}
                >
                  Unstitched Cloth Pieces (1m - 1.2m)
                </button>
              </div>
              <span className="text-[10px] text-charcoal/60">
                {displayedProducts.length} BLOUSE DESIGNS AVAILABLE
              </span>
            </div>

            {/* Product Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7 lg:gap-8">
              {displayedProducts.map((product) => {
                const currentShadeIndex = selectedShades[product.id] || 0;
                const isFav = !!favorites[product.id];
                return (
                  <article key={product.id} className="group flex flex-col cursor-pointer" onClick={() => setQuickViewProduct(product)}>
                    <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#ECE4D8] p-5 flex flex-col justify-between border border-gold/30 shadow-sm transition-all duration-300 group-hover:shadow-[0_12px_32px_rgba(197,155,75,0.22)] group-hover:border-gold/60">
                      <div className="flex justify-between items-start z-10">
                        <span className={`text-[9px] tracking-[0.2em] font-semibold uppercase px-3 py-1 rounded-full border shadow-xs ${product.tagClass}`}>
                          {product.tag}
                        </span>
                        <button onClick={(e) => toggleFavorite(product.id, e)} className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-charcoal/70 hover:text-burgundy transition-colors border border-gold/20 cursor-pointer">
                          <Heart className={`w-3.5 h-3.5 transition-colors ${isFav ? 'fill-burgundy text-burgundy' : ''}`} />
                        </button>
                      </div>
                      <div className="absolute inset-0 overflow-hidden">
                        <img src={product.image} alt={product.alt} className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
                        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/60 to-transparent pointer-events-none"></div>
                      </div>
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                        <span className="px-5 py-2.5 rounded-full bg-white/95 text-burgundy text-[10px] tracking-[0.22em] uppercase font-semibold border border-gold/50 shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform">
                          Examine Details
                        </span>
                      </div>
                      <div className="z-10 flex items-center justify-between text-[10px] text-white pt-2.5 font-sans tracking-wide">
                        <span className="bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">{product.daysOnLoom} days handloom</span>
                        <span className="font-medium text-gold-light tracking-widest uppercase bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">{product.weaveType}</span>
                      </div>
                    </div>
                    <div className="pt-4 flex flex-col">
                      <div className="flex items-baseline justify-between mb-1">
                        <h3 className="font-serif text-xl text-charcoal font-normal group-hover:text-burgundy transition-colors">{product.name}</h3>
                        <span className="font-serif text-lg font-medium gold-metallic-text">{product.priceFormatted}</span>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[11px] text-charcoal/50 font-sans tracking-wide">{product.subCategory === 'ready-made' ? 'Ready-Made (Sizes 34-42)' : 'Unstitched Cut Piece'}</span>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {product.shades.map((hex, sIdx) => (
                            <button key={hex} onClick={() => setSelectedShades(prev => ({ ...prev, [product.id]: sIdx }))} className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer ${currentShadeIndex === sIdx ? 'border-2 border-gold/70 scale-110 shadow-xs' : 'border border-white shadow-xs'}`} style={{ backgroundColor: hex }} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* BEGIN: TraceabilityBanner (Shown across pages for authenticity) */}
        <section className="bg-burgundy text-[#F4EDE2] py-16 sm:py-20 border-y border-burgundy-900 mt-12" data-purpose="loom-traceability" id="weavers">
          <div className="max-w-[1200px] mx-auto px-6 lg:px-12 text-center">
            <div className="inline-flex items-center gap-5 justify-center text-[10px] tracking-[0.3em] uppercase text-gold mb-8 border-b border-gold/20 pb-4 flex-wrap">
              <span className="text-[9px]">✦</span>
              <span>Silk Mark Certified 100% Pure Mulberry Silk</span>
              <span className="text-[9px]">✦</span>
              <span>Geographical Indication (GI) Varanasi #VNS-2026</span>
              <span className="text-[9px]">✦</span>
              <span>Zero Synthetic Rayon</span>
              <span className="text-[9px]">✦</span>
            </div>
            <blockquote className="font-serif text-3xl sm:text-4xl md:text-5xl font-light italic leading-snug max-w-4xl mx-auto mb-6 text-[#FAF4EA]">
              “A true Banarasi is not created by machines in hours, but through conversations between <span className="gold-luminous-text font-normal not-italic">fingers and silk</span> over weeks.”
            </blockquote>
            <p className="text-[11px] tracking-[0.28em] uppercase font-sans text-gold-light mb-12 sm:mb-14">
              Master Weaver Guild · Madanpura &amp; Lohta, Varanasi
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-gold/20 max-w-4xl mx-auto text-left">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-burgundy-900/60 border border-gold/40 flex items-center justify-center flex-shrink-0 text-gold text-xs font-serif shadow-inner">
                  01
                </div>
                <div>
                  <h4 className="text-sm font-serif font-normal tracking-wide text-[#FAF4EA] mb-1">
                    Direct Loom Traceability
                  </h4>
                  <p className="text-xs text-[#E8D9C8]/75 leading-relaxed font-light">
                    Each saree carries a registered weave mark with verified artisan provenance and master craft seal.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-burgundy-900/60 border border-gold/40 flex items-center justify-center flex-shrink-0 text-gold text-xs font-serif shadow-inner">
                  02
                </div>
                <div>
                  <h4 className="text-sm font-serif font-normal tracking-wide text-[#FAF4EA] mb-1">
                    Fall, Pico &amp; Matching Underskirt
                  </h4>
                  <p className="text-xs text-[#E8D9C8]/75 leading-relaxed font-light">
                    Custom complimentary fall &amp; pico finishing plus color-matched pure cotton underskirt selection ready at checkout.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-burgundy-900/60 border border-gold/40 flex items-center justify-center flex-shrink-0 text-gold text-xs font-serif shadow-inner">
                  03
                </div>
                <div>
                  <h4 className="text-sm font-serif font-normal tracking-wide text-[#FAF4EA] mb-1">
                    Heirloom Gift Wrap &amp; Note
                  </h4>
                  <p className="text-xs text-[#E8D9C8]/75 leading-relaxed font-light">
                    Option of bespoke hand-pressed message note, muslin storage pouch &amp; royal trousseau gift packaging at checkout.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
        {/* END: TraceabilityBanner */}
      </div>

      {/* BEGIN: SiteFooter */}
      <footer className="bg-oatmeal text-charcoal pt-16 pb-12 border-t border-gold/30" data-purpose="site-footer">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-14 border-b border-gold/20">
            {/* Col 1 & 2: Brand Manifesto & Newsletter */}
            <div className="lg:col-span-2 pr-0 lg:pr-8">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-gold text-xs">✦</span>
                <span className="font-serif text-3xl tracking-[0.42em] uppercase text-black font-medium">
                  EKAM
                </span>
              </div>
              <p className="text-xs text-charcoal/70 leading-relaxed max-w-sm mb-6">
                Preserving India's artisanal handloom heritage. Curating handcrafted sarees, ready-made and unstitched blouses across Chanderi, Kota Doria, Organza, Ajrakh, Chikankari, and Banarasi weaves.
              </p>
              <form 
                className="flex max-w-sm gap-2" 
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newsletterEmail) {
                    triggerToast('Welcome to the EKAM Private Salon Archive');
                    setNewsletterEmail('');
                  }
                }}
              >
                <input 
                  className="w-full text-xs bg-white/70 border border-gold/40 rounded-full px-4 py-2.5 focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold placeholder:text-charcoal/40" 
                  placeholder="Enter your email for private salon edits" 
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
                <span className="text-gold text-[8px]">✦</span>
                <span>Shop By Category</span>
              </h5>
              <ul className="space-y-2.5 text-xs text-charcoal/70">
                <li><button onClick={() => navigateTo('new-arrivals')} className="hover:text-burgundy transition-colors text-left cursor-pointer">New Arrivals</button></li>
                <li><button onClick={() => navigateTo('sarees')} className="hover:text-burgundy transition-colors text-left cursor-pointer">All Sarees</button></li>
                <li><button onClick={() => { navigateTo('blouses'); setBlouseTypeFilter('ready-made'); }} className="hover:text-burgundy transition-colors text-left cursor-pointer">Blouses (Ready-Made)</button></li>
                <li><button onClick={() => { navigateTo('blouses'); setBlouseTypeFilter('unstitched'); }} className="hover:text-burgundy transition-colors text-left cursor-pointer">Blouses (Cloth Piece)</button></li>
                <li><button onClick={() => { navigateTo('home'); setTimeout(() => document.getElementById('bestsellers')?.scrollIntoView({ behavior: 'smooth' }), 50); }} className="hover:text-burgundy transition-colors text-left cursor-pointer">Best Sellers</button></li>
              </ul>
            </div>

            {/* Col 4: Provenance */}
            <div>
              <h5 className="text-xs tracking-[0.16em] uppercase font-semibold text-charcoal mb-4 flex items-center gap-1.5">
                <span className="text-gold text-[8px]">✦</span>
                <span>Provenance</span>
              </h5>
              <ul className="space-y-2.5 text-xs text-charcoal/70">
                <li><button onClick={() => setIsWeaverModalOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Meet Master Abdul Rehman</button></li>
                <li><button onClick={() => setIsWeaverModalOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">The Lohta Weaver Guild</button></li>
                <li><span className="hover:text-burgundy transition-colors cursor-pointer" onClick={() => triggerToast('Registered under Varanasi Weavers Association #VNS-2026')}>GI Tag Registry</span></li>
                <li><span className="hover:text-burgundy transition-colors cursor-pointer" onClick={() => triggerToast('Central Silk Board of India Silk Mark #SM-9941')}>Silk Mark Authentication</span></li>
                <li><span className="hover:text-burgundy transition-colors cursor-pointer" onClick={() => triggerToast('70% of proceeds go directly to weaver guild artisans')}>Artisan Welfare Fund</span></li>
              </ul>
            </div>

            {/* Col 5: Client Concierge */}
            <div>
              <h5 className="text-xs tracking-[0.16em] uppercase font-semibold text-charcoal mb-4 flex items-center gap-1.5">
                <span className="text-gold text-[8px]">✦</span>
                <span>Concierge &amp; Services</span>
              </h5>
              <ul className="space-y-2.5 text-xs text-charcoal/70">
                <li><button onClick={() => setIsCartOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Fall &amp; Pico Customization</button></li>
                <li><button onClick={() => setIsCartOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Matching Underskirt Option</button></li>
                <li><button onClick={() => setIsCartOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Gift Wrap &amp; Note at Checkout</button></li>
                <li><button onClick={() => setIsSalonModalOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Fabric &amp; Care Guidance</button></li>
                <li><button onClick={() => setIsSalonModalOpen(true)} className="hover:text-burgundy transition-colors text-left cursor-pointer">Private Styling Salon</button></li>
              </ul>
            </div>
          </div>

          {/* Copyright & Bottom Bar */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-charcoal/50 gap-4">
            <p>© 2026 EKAM Handloom Heritage Pvt. Ltd. All rights reserved.</p>
            <div className="flex items-center space-x-6">
              <span className="hover:underline cursor-pointer" onClick={() => triggerToast('Protected by Handloom Heritage Craft Privacy Protocol')}>Privacy Policy</span>
              <span className="hover:underline cursor-pointer" onClick={() => triggerToast('Authentic Weave Warranty: Guaranteed 100% natural Mulberry silk')}>Terms of Craft</span>
              <span className="hover:underline cursor-pointer" onClick={() => triggerToast('Geographical Indication Registry: Government of India #VNS-2026')}>GI Certificate #VNS-2026</span>
            </div>
          </div>
        </div>
      </footer>
      {/* END: SiteFooter */}

      {/* QUICK VIEW / EXAMINE WEAVE MODAL */}
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-3xl w-full border border-gold/40 shadow-[0_20px_50px_rgba(197,155,75,0.25)] overflow-hidden relative max-h-[90vh] flex flex-col md:flex-row">
            <button 
              onClick={() => setQuickViewProduct(null)}
              className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center text-charcoal hover:text-burgundy transition-colors border border-gold/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            
            {/* Modal Left Image */}
            <div className="md:w-1/2 relative min-h-[300px] md:min-h-full bg-[#EFE9E0]">
              <img 
                src={quickViewProduct.image} 
                alt={quickViewProduct.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                <span className="bg-black/50 backdrop-blur-sm text-gold-light text-[10px] tracking-widest uppercase px-3 py-1 rounded-full border border-gold/30">
                  {quickViewProduct.daysOnLoom} Days on Loom
                </span>
                <span className="bg-burgundy text-[#FAF4ED] text-[9px] tracking-widest uppercase px-3 py-1 rounded-full border border-gold/40">
                  GI Certified
                </span>
              </div>
            </div>

            {/* Modal Right Info */}
            <div className="md:w-1/2 p-6 sm:p-8 flex flex-col justify-between overflow-y-auto">
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-gold text-[8px]">✦</span>
                  <span className="text-[9px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold block">
                    BANARAS HERITAGE ARCHIVE
                  </span>
                </div>
                <h3 className="font-serif text-3xl text-charcoal font-normal mb-2">
                  {quickViewProduct.name}
                </h3>
                <div className="flex items-baseline gap-3 mb-4">
                  <span className="font-serif text-2xl font-medium gold-metallic-text">
                    {quickViewProduct.priceFormatted}
                  </span>
                  <span className="text-[11px] text-charcoal/50 font-sans tracking-wide">
                    Inclusive of all craft taxes &amp; duty
                  </span>
                </div>

                <p className="text-xs text-charcoal/70 leading-relaxed font-light mb-6">
                  {quickViewProduct.description}
                </p>

                {/* Craft Specs */}
                <div className="space-y-2 border-y border-gold/30 py-4 mb-6 text-xs text-charcoal/80">
                  <div className="flex justify-between">
                    <span className="text-charcoal/50">Weave Technique</span>
                    <span className="font-medium">{quickViewProduct.technique}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/50">Fabric Purity</span>
                    <span className="font-medium">100% Certified Mulberry Silk</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/50">Loom Origin</span>
                    <span className="font-medium">Varanasi Guild (Pit-Loom)</span>
                  </div>
                </div>

                {/* Shade Selection */}
                <div className="mb-6">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-charcoal/70 font-medium block mb-2">
                    Select Archive Shade:
                  </span>
                  <div className="flex items-center gap-2">
                    {quickViewProduct.shades.map((hex, idx) => {
                      const isCurrent = (selectedShades[quickViewProduct.id] || 0) === idx;
                      return (
                        <button
                          key={hex}
                          onClick={() => setSelectedShades(prev => ({ ...prev, [quickViewProduct.id]: idx }))}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-sans transition-all cursor-pointer ${isCurrent ? 'border-gold bg-white shadow-xs font-medium text-burgundy' : 'border-gold/30 bg-transparent text-charcoal/70 hover:border-gold'}`}
                        >
                          <span className="w-3 h-3 rounded-full border border-black/10" style={{ backgroundColor: hex }} />
                          <span>{quickViewProduct.shadeLabels[idx]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    addToCart(quickViewProduct, selectedShades[quickViewProduct.id] || 0);
                    setQuickViewProduct(null);
                  }}
                  className="flex-1 py-3.5 bg-burgundy hover:bg-burgundy-900 text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.45)] border border-gold/50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4 text-gold-light" />
                  <span>Add to Trousseau</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TROUSSEAU SLIDE-OVER DRAWER */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setIsCartOpen(false)}
          />
          <div className="relative w-full max-w-md bg-[#FAF7F2] h-full shadow-2xl border-l border-gold/40 flex flex-col z-10 animate-slide-left">
            {/* Drawer Header with Gold Accent */}
            <div className="p-6 border-b border-gold/30 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-gold text-[8px]">✦</span>
                  <span className="text-[9px] uppercase tracking-[0.3em] text-gold-dark font-sans font-semibold">
                    YOUR HEIRLOOM SELECTION
                  </span>
                </div>
                <h3 className="font-serif text-2xl text-charcoal font-normal">Trousseau Bag ({cartCount})</h3>
              </div>
              <button 
                onClick={() => setIsCartOpen(false)}
                className="w-8 h-8 rounded-full bg-white/70 hover:bg-white flex items-center justify-center text-charcoal transition-colors border border-gold/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Items */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {cart.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-16 h-16 rounded-full bg-gold/10 border border-gold/30 flex items-center justify-center mx-auto mb-4">
                    <ShoppingBag className="w-7 h-7 text-gold-dark" />
                  </div>
                  <p className="font-serif text-xl text-charcoal mb-1">Your trousseau is empty</p>
                  <p className="text-xs text-charcoal/60 mb-6">Discover authentic Banarasi brocades crafted slowly by our guild.</p>
                  <button
                    onClick={() => {
                      setIsCartOpen(false);
                      navigateTo('sarees');
                    }}
                    className="px-6 py-2.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-[11px] tracking-[0.2em] uppercase border border-gold/40 shadow-xs cursor-pointer"
                  >
                    Explore Looms
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {cart.map((item, idx) => (
                      <div key={`${item.product.id}-${item.selectedShade}`} className="flex gap-4 p-3 bg-white/70 rounded-xl border border-gold/30 shadow-2xs">
                        <img 
                          src={item.product.image} 
                          alt={item.product.name}
                          className="w-20 h-24 object-cover rounded-lg flex-shrink-0 border border-gold/20"
                        />
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-start">
                              <h4 className="font-serif text-lg text-charcoal font-normal leading-tight">{item.product.name}</h4>
                              <span className="font-serif text-sm font-medium text-charcoal">₹{(item.product.price * item.quantity).toLocaleString('en-IN')}</span>
                            </div>
                            <p className="text-[10px] text-charcoal/60 mt-0.5">{item.product.weaveType}</p>
                            <div className="flex items-center gap-1.5 mt-1.5">
                              <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: item.selectedShade }} />
                              <span className="text-[9px] uppercase tracking-wider text-charcoal/70">Selected Shade</span>
                            </div>
                          </div>
                          
                          <div className="flex items-center justify-between pt-2">
                            <div className="flex items-center border border-gold/30 rounded-full bg-white text-xs">
                              <button 
                                onClick={() => updateQuantity(idx, -1)}
                                className="px-2.5 py-0.5 hover:text-burgundy cursor-pointer"
                              >
                                -
                              </button>
                              <span className="px-2 text-[11px] font-medium">{item.quantity}</span>
                              <button 
                                onClick={() => updateQuantity(idx, 1)}
                                className="px-2.5 py-0.5 hover:text-burgundy cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                            <button 
                              onClick={() => setCart(prev => prev.filter((_, i) => i !== idx))}
                              className="text-[10px] text-charcoal/50 hover:text-burgundy underline uppercase tracking-wider cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Bespoke Finishing Customizations */}
                  <div className="border-t border-gold/30 pt-5 space-y-3.5">
                    <span className="text-[10px] uppercase tracking-[0.24em] text-gold-dark font-sans font-semibold block">
                      HERITAGE FINISHING &amp; SERVICES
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
                          <span>Royal Muslin Pouch &amp; Gift Box</span>
                          <span className="text-charcoal font-medium">+₹250</span>
                        </div>
                        <p className="text-[10px] text-charcoal/60 mt-0.5 leading-snug">
                          Pure cotton breathable muslin storage pouch &amp; gold-foiled rigid trousseau chest.
                        </p>
                      </div>
                    </label>

                    {includeGiftBox && (
                      <div className="pt-1">
                        <input
                          type="text"
                          value={giftNote}
                          onChange={(e) => setGiftNote(e.target.value)}
                          placeholder="Personalized calligraphy note for recipient..."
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
              <div className="p-6 border-t border-gold/30 bg-white/90 space-y-3">
                <div className="space-y-1.5 text-xs text-charcoal/70">
                  <div className="flex justify-between">
                    <span>Saree Subtotal</span>
                    <span>₹{cartSubtotal.toLocaleString('en-IN')}</span>
                  </div>
                  {addOnsTotal > 0 && (
                    <div className="flex justify-between">
                      <span>Bespoke Services</span>
                      <span>₹{addOnsTotal.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Heritage Loom Shipping</span>
                    <span className="text-gold-dark font-medium uppercase text-[10px] tracking-wider">Complimentary</span>
                  </div>
                  <div className="flex justify-between text-base font-serif text-charcoal font-medium pt-2 border-t border-gold/30 items-baseline">
                    <span>Total Valuation</span>
                    <span className="gold-metallic-text font-serif text-lg font-semibold">₹{finalTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    triggerToast(`Order confirmed for ₹${finalTotal.toLocaleString('en-IN')}! Preparing dispatch from Varanasi.`);
                    setCart([]);
                    setIsCartOpen(false);
                  }}
                  className="w-full py-4 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.24em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.45)] border border-gold/50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Proceed to Private Checkout</span>
                  <ArrowRight className="w-3.5 h-3.5 text-gold-light" />
                </button>
                <p className="text-[10px] text-center text-charcoal/50">
                  Protected by 100% Pure Mulberry Silk &amp; GI Tag Warranty
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WEAVER GUILD MODAL */}
      {isWeaverModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-2xl w-full border border-gold/40 shadow-[0_20px_50px_rgba(197,155,75,0.25)] overflow-hidden relative p-8">
            <button 
              onClick={() => setIsWeaverModalOpen(false)}
              className="absolute top-6 right-6 w-8 h-8 rounded-full bg-white/80 border border-gold/20 flex items-center justify-center text-charcoal hover:text-burgundy transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-full bg-burgundy text-gold-light flex items-center justify-center font-serif text-2xl font-normal border-2 border-gold/50 shadow-md">
                AR
              </div>
              <div>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-gold text-[8px]">✦</span>
                  <span className="text-[9px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold block">
                    3RD GENERATION WEAVER GUILD
                  </span>
                </div>
                <h3 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal">
                  Master Abdul Rehman
                </h3>
                <p className="text-xs text-charcoal/60">Madanpura &amp; Lohta Heritage Pit-Looms, Varanasi</p>
              </div>
            </div>

            <p className="text-xs text-charcoal/80 leading-relaxed font-light mb-6">
              For over seventy years, the Rehman family has tended to heirloom wooden pit-looms in the winding bylanes of Madanpura. Using purely hand-punched Jacquard graph cards (naksha patra), each royal Shikargah and Tanchoi pattern requires up to 34 days of steady coordinate throwing by master and apprentice.
            </p>

            <div className="grid grid-cols-3 gap-4 p-4 bg-white/80 rounded-2xl border border-gold/30 mb-6 text-center shadow-2xs">
              <div>
                <p className="font-serif text-2xl text-charcoal">1948</p>
                <p className="text-[9px] text-charcoal/60 uppercase tracking-widest font-sans">Looms Established</p>
              </div>
              <div>
                <p className="font-serif text-2xl text-gold-dark">#VNS-2026</p>
                <p className="text-[9px] text-charcoal/60 uppercase tracking-widest font-sans">GI Registered</p>
              </div>
              <div>
                <p className="font-serif text-2xl text-charcoal">70%</p>
                <p className="text-[9px] text-charcoal/60 uppercase tracking-widest font-sans">Artisan Direct Share</p>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button 
                onClick={() => {
                  setIsWeaverModalOpen(false);
                  setIsSalonModalOpen(true);
                }}
                className="px-6 py-2.5 rounded-full border border-gold/50 text-burgundy text-xs uppercase tracking-wider hover:border-gold hover:bg-gold/10 transition-colors cursor-pointer"
              >
                Book Guild Consultation
              </button>
              <button 
                onClick={() => setIsWeaverModalOpen(false)}
                className="px-6 py-2.5 rounded-full bg-burgundy hover:bg-[#581720] text-[#FAF6F0] text-xs uppercase tracking-wider border border-gold/40 shadow-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRIVATE SALON MODAL */}
      {isSalonModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-lg w-full border border-gold/40 shadow-[0_20px_50px_rgba(197,155,75,0.25)] p-8 relative">
            <button 
              onClick={() => setIsSalonModalOpen(false)}
              className="absolute top-6 right-6 w-8 h-8 rounded-full bg-white/80 border border-gold/20 flex items-center justify-center text-charcoal hover:text-burgundy transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-gold text-[8px]">✦</span>
              <span className="text-[9px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold block">
                CONCIERGE STYLING
              </span>
            </div>
            <h3 className="font-serif text-3xl text-charcoal font-normal mb-3">
              Private Salon Appointment
            </h3>
            <p className="text-xs text-charcoal/70 leading-relaxed font-light mb-6">
              Connect with our master textile curators for bespoke trousseau curation, heirloom drape styling, or custom color-warp commissions.
            </p>

            <form 
              onSubmit={(e) => {
                e.preventDefault();
                triggerToast('Appointment requested. A senior concierge will contact you within 4 hours.');
                setIsSalonModalOpen(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Your Name</label>
                <input 
                  type="text" 
                  required 
                  placeholder="e.g. Radhika Singhania"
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
                <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Salon Preference</label>
                <select className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none">
                  <option>Virtual High-Definition Loom Tour (Video)</option>
                  <option>Private Showroom Salon (Varanasi / Delhi)</option>
                  <option>Bridal Trousseau Curation (3+ Sarees)</option>
                </select>
              </div>

              <button 
                type="submit"
                className="w-full py-3.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.45)] border border-gold/50 mt-4 cursor-pointer"
              >
                Confirm Salon Reservation
              </button>
            </form>
          </div>
        </div>
      )}

      {/* WRITE A REVIEW MODAL */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-lg w-full border border-gold/40 shadow-[0_20px_50px_rgba(197,155,75,0.25)] p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
            <button 
              onClick={() => setIsReviewModalOpen(false)}
              className="absolute top-6 right-6 w-8 h-8 rounded-full bg-white/80 border border-gold/20 flex items-center justify-center text-charcoal hover:text-burgundy transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-gold text-[8px]">✦</span>
              <span className="text-[9px] tracking-[0.28em] uppercase text-gold-dark font-sans font-semibold block">
                HEIRLOOM ARCHIVES
              </span>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl text-charcoal font-normal mb-2">
              Share Your Weave Story
            </h3>
            <p className="text-xs text-charcoal/70 leading-relaxed font-light mb-6">
              Tell future brides and textile lovers about the drape, zari luster, and craftsmanship of your EKAM handloom.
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
                    placeholder="e.g. Radhika Singhania"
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
                  <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Weave / Saree Name</label>
                  <select 
                    value={newReviewForm.product}
                    onChange={(e) => setNewReviewForm({ ...newReviewForm, product: e.target.value })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none"
                  >
                    {ALL_PRODUCTS.map(p => (
                      <option key={p.id} value={p.name}>{p.name}</option>
                    ))}
                    <option value="Custom Bridal Trousseau">Custom Bridal Trousseau</option>
                  </select>
                </div>
                <div>
                  <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Occasion Category</label>
                  <select 
                    value={newReviewForm.category}
                    onChange={(e) => setNewReviewForm({ ...newReviewForm, category: e.target.value as any })}
                    className="w-full bg-white border border-gold/40 rounded-xl px-3 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none"
                  >
                    <option value="bridal">Bridal Trousseau</option>
                    <option value="connoisseur">Textile Connoisseur / Collector</option>
                    <option value="international">Global Diaspora Client</option>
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
                <label className="block text-charcoal/70 uppercase tracking-wider text-[10px] mb-1 font-medium">Your Weave Experience &amp; Review</label>
                <textarea 
                  required
                  rows={4}
                  value={newReviewForm.quote}
                  onChange={(e) => setNewReviewForm({ ...newReviewForm, quote: e.target.value })}
                  placeholder="Describe the fabric feel, drape, zari luster, compliments received, or heirloom packaging..."
                  className="w-full bg-white border border-gold/40 rounded-xl px-4 py-2.5 text-xs text-charcoal focus:ring-1 focus:ring-gold focus:border-gold focus:outline-none resize-none"
                />
              </div>

              <button 
                type="submit"
                className="w-full py-3.5 bg-burgundy hover:bg-[#581720] text-[#FAF6F0] rounded-full text-xs font-medium tracking-[0.2em] uppercase transition-all shadow-[0_4px_20px_rgba(197,155,75,0.3)] hover:shadow-[0_6px_25px_rgba(197,155,75,0.45)] border border-gold/50 mt-4 cursor-pointer"
              >
                Publish Heirloom Review
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
