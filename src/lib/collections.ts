/**
 * Shop-by collections. A product can belong to any number of these; the admin
 * ticks them in the product form and the slugs are stored in products.collections.
 * Slugs are prefixed with their group so they never clash, and must not change
 * once products use them.
 */

export type CollectionGroupId = 'craft' | 'mood' | 'season' | 'occasion';

export interface CollectionItem {
  slug: string;
  name: string;
  description: string;
}

export interface CollectionGroup {
  id: CollectionGroupId;
  title: string;
  tagline: string;
  items: CollectionItem[];
}

export const COLLECTION_GROUPS: CollectionGroup[] = [
  {
    id: 'craft',
    title: 'Craft Traditions',
    tagline: "India's living textile crafts",
    items: [
      { slug: 'craft-weaving', name: 'The Art of Weaving', description: 'Banarasi, Kanjeevaram, Chanderi, Paithani' },
      { slug: 'craft-printing', name: 'The Art of Printing', description: 'Dabu, Bagru, Ajrakh, Kalamkari' },
      { slug: 'craft-embroidery', name: 'The Art of Embroidery', description: 'Chikankari, Kantha, Phulkari, Kutch' },
      { slug: 'craft-ikat', name: 'The Art of Ikat', description: 'Sambalpuri, Patola, Pochampally' },
      { slug: 'craft-treasures', name: 'The Treasures of India', description: 'Muga, Baluchari, Bomkai' },
    ],
  },
  {
    id: 'mood',
    title: 'Mood',
    tagline: 'Sarees that express you',
    items: [
      { slug: 'mood-bold-beautiful', name: 'Bold & Beautiful', description: 'Statement sarees for confident women.' },
      { slug: 'mood-subtle-charm', name: 'The Subtle Charm', description: 'Understated elegance and minimalism.' },
      { slug: 'mood-happy-vibrant', name: 'Happy & Vibrant', description: 'Colours that celebrate life.' },
      { slug: 'mood-royal-regal', name: 'Royal & Regal', description: 'Rich textures and timeless grandeur.' },
      { slug: 'mood-trendsetter', name: 'The Trendsetter', description: 'Contemporary styles and modern drapes.' },
      { slug: 'mood-easy-breezy', name: 'Easy Breezy', description: 'Relaxed, effortless everyday elegance.' },
      { slug: 'mood-allure-edit', name: 'The Allure Edit', description: 'Glamorous, captivating evening styles.' },
    ],
  },
  {
    id: 'season',
    title: 'Season',
    tagline: 'Sarees for every season',
    items: [
      { slug: 'season-spring-blossoms', name: 'Spring Blossoms', description: 'Pastels, florals, light cottons, organza and Chanderi.' },
      { slug: 'season-summer-soiree', name: 'Summer Soirée', description: 'Mul cotton, linen, Kota Doria, soft cotton and breathable fabrics.' },
      { slug: 'season-monsoon-magic', name: 'Monsoon Magic', description: 'Indigo, Ajrakh, Dabu, darker prints and easy-care fabrics.' },
      { slug: 'season-autumn-hues', name: 'Autumn Hues', description: 'Earthy tones, rust, mustard, silk cotton and textured weaves.' },
      { slug: 'season-winter-luxe', name: 'Winter Luxe', description: 'Silk, wool blends, rich textures, velvet accents and deeper colours.' },
    ],
  },
  {
    id: 'occasion',
    title: 'Occasion',
    tagline: 'A saree for every moment',
    items: [
      { slug: 'occasion-date-edit', name: 'The Date Edit', description: 'Coffee dates, romantic dinners and special meetings.' },
      { slug: 'occasion-everyday-grace', name: 'Everyday Grace', description: 'Office, shopping and daily wear.' },
      { slug: 'occasion-workwear-chic', name: 'Workwear Chic', description: 'Meetings, conferences and professional occasions.' },
      { slug: 'occasion-party-perfect', name: 'Party Perfect', description: 'Cocktail parties, celebrations and evening events.' },
      { slug: 'occasion-festive-vibes', name: 'Festive Vibes', description: 'Diwali, Durga Puja, Onam and family festivities.' },
      { slug: 'occasion-wedding-bells', name: 'Wedding Bells', description: 'Wedding guests, engagements and receptions.' },
      { slug: 'occasion-bridal-edit', name: 'The Bridal Edit', description: 'Bridal trousseau and wedding celebrations.' },
      { slug: 'occasion-traditions-rituals', name: 'Traditions & Rituals', description: 'Pujas, religious ceremonies and family occasions.' },
      { slug: 'occasion-special-moments', name: 'Special Moments', description: 'Birthdays, anniversaries and memorable milestones.' },
      { slug: 'occasion-evening-elegance', name: 'Evening Elegance', description: 'Dinners, cultural evenings and formal gatherings.' },
    ],
  },
];

const ALL_ITEMS: Array<CollectionItem & { group: CollectionGroup }> = COLLECTION_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g })));

export const COLLECTION_SLUGS: ReadonlySet<string> = new Set(ALL_ITEMS.map((i) => i.slug));

export function findCollection(slug: string | null | undefined) {
  return ALL_ITEMS.find((i) => i.slug === slug) ?? null;
}

/** Keeps only slugs that exist, without duplicates (guards against stale or tampered values). */
export function cleanCollectionSlugs(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((s): s is string => typeof s === 'string' && COLLECTION_SLUGS.has(s)))];
}

/** The existing sub-category that holds the Ekaah range. */
export const EKAAH_SUBCATEGORY = 'EKAAH-Uniquely You';

/** "Complete your look" add-ons offered on saree pages. */
export const LOOK_OPTIONS = [
  { id: 'blouse', label: 'A beautiful blouse to match' },
  { id: 'jewellery', label: 'A statement necklace & earrings' },
  { id: 'bangles', label: 'Elegant bangles & accessories' },
  { id: 'bag', label: 'A chic potli or handbag' },
  { id: 'footwear', label: 'A stylish pair of footwear' },
  { id: 'surprise', label: 'Surprise me! Style my complete look' },
] as const;

export type LookOptionId = (typeof LOOK_OPTIONS)[number]['id'];
