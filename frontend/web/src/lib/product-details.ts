import type { ShopCategory, ShopConcentration } from '@/lib/shop-constants';
import { SHOP_CATALOG_PRODUCTS, type ShopProduct } from '@/lib/shop-catalog';

export type FragranceNoteCategory =
  | 'Citrus'
  | 'Floral'
  | 'Spicy'
  | 'Woody'
  | 'Amber'
  | 'Vanilla'
  | 'Gourmand'
  | 'Musk'
  | 'Oud'
  | 'Fresh'
  | 'Fruity'
  | 'Aromatic';

export interface FragranceNoteItem {
  readonly name: string;
  /** Live notes carry free-text categories from the admin; dummy data uses the union. */
  readonly category: FragranceNoteCategory | (string & {});
}

export interface FragranceNotePyramid {
  readonly top: readonly FragranceNoteItem[];
  readonly heart: readonly FragranceNoteItem[];
  readonly base: readonly FragranceNoteItem[];
}

export interface FragrancePerformance {
  /** Empty string when the product has no value; display sites skip empty labels. */
  readonly longevityLabel: string;
  readonly longevityScore: 1 | 2 | 3 | 4 | 5 | null;
  readonly sillageLabel: string;
  readonly sillageScore: 1 | 2 | 3 | 4 | 5 | null;
  readonly bestSeason: string;
  readonly bestTime: string;
}

export interface ProductVariant {
  readonly id: string;
  readonly sizeMl: number;
  readonly formatLabel: 'Travel Decant' | 'Full Bottle' | 'Tester';
  /** Empty when unknown (the public API does not expose SKUs); the picker then hides it. */
  readonly sku: string;
  readonly priceBdt: number;
  readonly compareAtPriceBdt?: number;
  readonly stockQuantity: number;
}

export interface ProductGalleryImage {
  readonly id: string;
  readonly src: string;
  readonly alt: string;
  readonly caption: string;
}

export interface ProductReview {
  readonly id: string;
  readonly author: string;
  readonly city: string;
  readonly rating: 4 | 5;
  readonly verifiedSizeMl: number;
  readonly dateLabel: string;
  readonly comment: string;
  readonly longevityNote: string;
}

export interface ProductDetail {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly brand: string;
  readonly brandSlug: string;
  /** `null` when the brand has no category set yet. */
  readonly category: Exclude<ShopCategory, 'all'> | null;
  readonly categoryLabel: string;
  readonly gender: 'male' | 'female' | 'unisex';
  readonly genderLabel: string;
  readonly concentration: ShopConcentration | (string & {});
  readonly concentrationLabel: string;
  readonly notes: readonly string[];
  readonly notePyramid: FragranceNotePyramid;
  readonly performance: FragrancePerformance;
  readonly variants: readonly ProductVariant[];
  readonly defaultSizeMl: number;
  readonly images: readonly ProductGalleryImage[];
  readonly summaryTagline: string;
  readonly storyParagraphs: readonly string[];
  readonly reviews: readonly ProductReview[];
}

const CATEGORY_LABELS: Record<Exclude<ShopCategory, 'all'>, string> = {
  'middle-eastern': 'Middle Eastern',
  designer: 'Designer',
  niche: 'Niche',
};

const GENDER_LABELS: Record<'male' | 'female' | 'unisex', string> = {
  male: 'Men',
  female: 'Women',
  unisex: 'Unisex',
};

const CONCENTRATION_LABELS: Record<ShopConcentration, string> = {
  EDP: 'Eau de Parfum',
  EDT: 'Eau de Toilette',
  Parfum: 'Parfum',
  'Extrait de Parfum': 'Extrait de Parfum',
  Attar: 'Concentrated Attar',
};

const BRAND_SLUG_OVERRIDES: Record<string, string> = {
  'French Avenue': 'french-avenue',
  Rayhaan: 'rayhaan',
  Afnan: 'afnan',
  'Ahmed Al Maghribi': 'ahmed-al-maghribi',
  'Al Haramain': 'al-haramain',
  'Arabiyat Prestige': 'arabiyat-prestige',
  Armaf: 'armaf',
  Amouage: 'amouage',
  Khadlaj: 'khadlaj',
  Lattafa: 'lattafa',
  Rasasi: 'rasasi',
  Dior: 'dior',
  'Parfums de Marly': 'parfums-de-marly',
  Xerjoff: 'xerjoff',
};

interface EditorialOverride {
  readonly summaryTagline: string;
  readonly notePyramid: FragranceNotePyramid;
  readonly performance: FragrancePerformance;
  readonly storyParagraphs: readonly string[];
  readonly reviews: readonly ProductReview[];
}

const EDITORIAL_OVERRIDES: Record<string, EditorialOverride> = {
  'french-avenue-liquid-brun': {
    summaryTagline:
      'Velvety Ceylon cinnamon and bourbon vanilla draped over warm elemi resin and roasted praline.',
    notePyramid: {
      top: [
        { name: 'Ceylon Cinnamon', category: 'Spicy' },
        { name: 'Cardamom Pod', category: 'Spicy' },
        { name: 'Orange Blossom', category: 'Floral' },
        { name: 'Calabrian Bergamot', category: 'Citrus' },
      ],
      heart: [
        { name: 'Bourbon Vanilla', category: 'Vanilla' },
        { name: 'Elemi Resin', category: 'Amber' },
      ],
      base: [
        { name: 'Roasted Praline', category: 'Gourmand' },
        { name: 'Guaiac Wood', category: 'Woody' },
        { name: 'Ambroxan', category: 'Amber' },
        { name: 'Cashmere Musk', category: 'Musk' },
      ],
    },
    performance: {
      longevityLabel: '10–12 Hours',
      longevityScore: 5,
      sillageLabel: 'Strong Projection',
      sillageScore: 4,
      bestSeason: 'Autumn & Winter',
      bestTime: 'Evening & Occasions',
    },
    storyParagraphs: [
      'Liquid Brun opens with an unmistakable swirl of warm Ceylon cinnamon and bright orange blossom before settling into a deeply comforting heart of Madagascar bourbon vanilla.',
      'As the hours unfold in Dhaka evenings, smoky guaiac wood and caramelized praline anchor the composition on skin and fabric for over ten hours without turning cloying.',
    ],
    reviews: [
      {
        id: 'rev-lb-1',
        author: 'Tanvir Ahmed',
        city: 'Dhaka',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '2 weeks ago',
        comment:
          'Batch code verified right at delivery. Two sprays lasted through an entire wedding reception in Gulshan with constant compliments on the vanilla-cinnamon trail.',
        longevityNote: '10+ hrs on skin',
      },
      {
        id: 'rev-lb-2',
        author: 'Nafis Chowdhury',
        city: 'Chattogram',
        rating: 5,
        verifiedSizeMl: 10,
        dateLabel: '1 month ago',
        comment:
          'Started with the 10 ml travel decant to test in humid weather and immediately ordered the 100 ml bottle. Atomizer mist is crisp and packaging was double-boxed.',
        longevityNote: '9 hrs in coastal humidity',
      },
      {
        id: 'rev-lb-3',
        author: 'Farhana Rahman',
        city: 'Sylhet',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '1 month ago',
        comment:
          'Gifted this to my husband and ended up wearing it myself. Smooth, expensive-smelling bourbon vanilla without harsh synthetic alcohol opening.',
        longevityNote: '12+ hrs on fabric',
      },
    ],
  },
  'afnan-supremacy-collectors-edition': {
    summaryTagline:
      'Crisp bergamot and white florals grounded by smoked oakmoss, birch wood, and mineral ambergris.',
    notePyramid: {
      top: [
        { name: 'Pineapple', category: 'Fruity' },
        { name: 'Bergamot', category: 'Citrus' },
        { name: 'White Floral', category: 'Floral' },
        { name: 'Apple', category: 'Fruity' },
      ],
      heart: [
        { name: 'Orange Blossom', category: 'Floral' },
        { name: 'Birch', category: 'Woody' },
        { name: 'Amber', category: 'Amber' },
      ],
      base: [
        { name: 'Oakmoss', category: 'Woody' },
        { name: 'Musk', category: 'Musk' },
        { name: 'Ambergris', category: 'Amber' },
      ],
    },
    performance: {
      longevityLabel: '10+ Hours',
      longevityScore: 5,
      sillageLabel: 'Radiant Trail',
      sillageScore: 5,
      bestSeason: 'All Season',
      bestTime: 'Day to Night',
    },
    storyParagraphs: [
      "Supremacy Collector's Edition refines the beloved smoky-fruity signature with a luminous white-floral bridge and an ultra-dense oakmoss-ambergris dry down.",
      'Engineered to hold its structure in warm South Asian afternoons while projecting effortlessly into cooler air-conditioned spaces.',
    ],
    reviews: [
      {
        id: 'rev-afnan-1',
        author: 'Rashedul Islam',
        city: 'Dhaka',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '1 week ago',
        comment:
          'Best signature all-rounder in my rotation right now. Crisp pineapple opening and a serious smoky oakmoss base that stays noticeable past 6 PM.',
        longevityNote: '10 hrs on shirt',
      },
      {
        id: 'rev-afnan-2',
        author: 'Mahmudul Hasan',
        city: 'Rajshahi',
        rating: 5,
        verifiedSizeMl: 150,
        dateLabel: '3 weeks ago',
        comment:
          'Cash on delivery reached Rajshahi in 48 hours. Sealed box with pristine presentation—100% genuine batch.',
        longevityNote: '9–10 hrs overall',
      },
    ],
  },
  'rayhaan-lion': {
    summaryTagline:
      'Vibrant pear and lavender spiced with cardamom over an addictive vanilla-mint and cedarwood core.',
    notePyramid: {
      top: [
        { name: 'Green Pear', category: 'Fruity' },
        { name: 'Wild Lavender', category: 'Aromatic' },
        { name: 'Crushed Mint', category: 'Fresh' },
        { name: 'Bergamot', category: 'Citrus' },
      ],
      heart: [
        { name: 'Cardamom', category: 'Spicy' },
        { name: 'Cinnamon Bark', category: 'Spicy' },
        { name: 'Clary Sage', category: 'Aromatic' },
      ],
      base: [
        { name: 'Black Vanilla', category: 'Vanilla' },
        { name: 'Golden Amber', category: 'Amber' },
        { name: 'Atlas Cedar', category: 'Woody' },
        { name: 'Patchouli', category: 'Woody' },
      ],
    },
    performance: {
      longevityLabel: '8–10 Hours',
      longevityScore: 4,
      sillageLabel: 'Bold Projection',
      sillageScore: 4,
      bestSeason: 'Autumn & Winter',
      bestTime: 'Evening & Social',
    },
    storyParagraphs: [
      'Rayhaan Lion commands attention from the very first spray, pairing juicy pear and aromatic mint with warm cardamom and toasted cinnamon.',
      'Its magnetic black vanilla and cedarwood dry down makes it a standout choice for evening gatherings, dinners, and festive occasions.',
    ],
    reviews: [
      {
        id: 'rev-lion-1',
        author: 'Imran Hossain',
        city: 'Rajshahi',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '2 weeks ago',
        comment:
          'Projection in the first three hours is phenomenal. The bottle weight and gold medallion feel ultra-luxury, and Ruvlora packed it securely.',
        longevityNote: '9 hrs strong trail',
      },
      {
        id: 'rev-lion-2',
        author: 'Sajid Karim',
        city: 'Dhaka',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '1 month ago',
        comment:
          'Sweet yet masculine thanks to the lavender and mint lift. Easily my most complimented bottle for winter evenings.',
        longevityNote: '8.5 hrs on skin',
      },
    ],
  },
  'lattafa-khamrah-qahwa': {
    summaryTagline:
      'Roasted Arabica coffee and cardamom steeped in candied dates, praline, and creamy benzoin.',
    notePyramid: {
      top: [
        { name: 'Cardamom', category: 'Spicy' },
        { name: 'Ginger', category: 'Spicy' },
        { name: 'Cinnamon', category: 'Spicy' },
      ],
      heart: [
        { name: 'Praline', category: 'Gourmand' },
        { name: 'Candied Fruits', category: 'Gourmand' },
        { name: 'White Flowers', category: 'Floral' },
      ],
      base: [
        { name: 'Arabica Coffee', category: 'Gourmand' },
        { name: 'Tonka Bean', category: 'Vanilla' },
        { name: 'Benzoin', category: 'Amber' },
        { name: 'Madagascar Vanilla', category: 'Vanilla' },
      ],
    },
    performance: {
      longevityLabel: '12+ Hours',
      longevityScore: 5,
      sillageLabel: 'Beast Mode',
      sillageScore: 5,
      bestSeason: 'Winter & Cooler Nights',
      bestTime: 'Night & Formal',
    },
    storyParagraphs: [
      'Khamrah Qahwa deepens the cult-favorite spiced gourmand profile with a rich, dark-roasted Arabica coffee infusion that balances sweetness with roasted sophistication.',
      'A single application lingers effortlessly on winter shawls and coats for days.',
    ],
    reviews: [
      {
        id: 'rev-qahwa-1',
        author: 'Zarin Tasnim',
        city: 'Dhaka',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '3 weeks ago',
        comment:
          'That bitter coffee note on top of the warm praline makes it miles better than overly sweet vanilla scents. Lasts till the next morning.',
        longevityNote: '12+ hrs effortlessly',
      },
    ],
  },
  'armaf-club-de-nuit-intense-man': {
    summaryTagline:
      'Zesty lemon and blackcurrant cut through smoky birch and velvety musk in pure Parfum concentration.',
    notePyramid: {
      top: [
        { name: 'Lemon', category: 'Citrus' },
        { name: 'Pineapple', category: 'Fruity' },
        { name: 'Blackcurrant', category: 'Fruity' },
        { name: 'Bergamot', category: 'Citrus' },
      ],
      heart: [
        { name: 'Smoky Birch', category: 'Woody' },
        { name: 'Jasmine', category: 'Floral' },
        { name: 'Rose', category: 'Floral' },
      ],
      base: [
        { name: 'Musk', category: 'Musk' },
        { name: 'Ambergris', category: 'Amber' },
        { name: 'Patchouli', category: 'Woody' },
        { name: 'Vanilla', category: 'Vanilla' },
      ],
    },
    performance: {
      longevityLabel: '10–12 Hours',
      longevityScore: 5,
      sillageLabel: 'Strong Projection',
      sillageScore: 4,
      bestSeason: 'All Season',
      bestTime: 'Office & Evening',
    },
    storyParagraphs: [
      'Formulated in higher Parfum density for smoother opening balance, Club de Nuit Intense Man pairs crisp citrus brightness with unmistakable smoky birchwood.',
      'Built for humid commutes and formal boardrooms alike—clean, commanding, and timeless.',
    ],
    reviews: [
      {
        id: 'rev-cdnim-1',
        author: 'Ashfaqur Rahman',
        city: 'Khulna',
        rating: 5,
        verifiedSizeMl: 150,
        dateLabel: '2 weeks ago',
        comment:
          'Much smoother opening than the EDT. The dry down at hour two is pure class and lasts my entire workday.',
        longevityNote: '10 hrs office wear',
      },
    ],
  },
  'dior-sauvage-elixir': {
    summaryTagline:
      'Concentrated nutmeg, cinnamon, and French lavender anchored by dark Haitian vetiver and licorice wood.',
    notePyramid: {
      top: [
        { name: 'Nutmeg', category: 'Spicy' },
        { name: 'Cinnamon', category: 'Spicy' },
        { name: 'Cardamom', category: 'Spicy' },
        { name: 'Grapefruit', category: 'Citrus' },
      ],
      heart: [{ name: 'AOP Lavender', category: 'Aromatic' }],
      base: [
        { name: 'Licorice', category: 'Gourmand' },
        { name: 'Sandalwood', category: 'Woody' },
        { name: 'Amber', category: 'Amber' },
        { name: 'Haitian Vetiver', category: 'Woody' },
      ],
    },
    performance: {
      longevityLabel: '14+ Hours',
      longevityScore: 5,
      sillageLabel: 'Room-Filling',
      sillageScore: 5,
      bestSeason: 'Autumn & Winter',
      bestTime: 'Evening & Black Tie',
    },
    storyParagraphs: [
      'Composed like a fine liqueur of rare spices and bespoke French lavender essence, Sauvage Elixir delivers extraordinary concentration in every single spray.',
      'Two sprays suffice for an entire evening—crafted for collectors who demand uncompromising depth and authenticity.',
    ],
    reviews: [
      {
        id: 'rev-elixir-1',
        author: 'Tariqul Haque',
        city: 'Dhaka',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '1 week ago',
        comment:
          '100% genuine Dior bottle with intact cellophane and verifiable batch engraving. Two sprays honestly last 14 hours.',
        longevityNote: '14+ hrs verified',
      },
    ],
  },
  'parfums-de-marly-althair': {
    summaryTagline:
      'Haute-parfumerie bourbon vanilla illuminated by cinnamon, cardamom, and silky guaiac wood.',
    notePyramid: {
      top: [
        { name: 'Orange Blossom', category: 'Floral' },
        { name: 'Bergamot', category: 'Citrus' },
        { name: 'Cinnamon', category: 'Spicy' },
        { name: 'Cardamom', category: 'Spicy' },
      ],
      heart: [
        { name: 'Bourbon Vanilla', category: 'Vanilla' },
        { name: 'Elemi', category: 'Amber' },
      ],
      base: [
        { name: 'Guaiac Wood', category: 'Woody' },
        { name: 'Praline', category: 'Gourmand' },
        { name: 'Ambrox', category: 'Amber' },
        { name: 'Musk', category: 'Musk' },
      ],
    },
    performance: {
      longevityLabel: '10–12 Hours',
      longevityScore: 5,
      sillageLabel: 'Refined Aura',
      sillageScore: 4,
      bestSeason: 'Autumn & Winter',
      bestTime: 'Evening & Formal',
    },
    storyParagraphs: [
      'Althaïr celebrates the noble warmth of natural bourbon vanilla, sculpted with sparkling citrus and airy musk so it feels luminous rather than heavy.',
      'An icon of modern French niche perfumery, sourced directly and delivered sealed across Bangladesh.',
    ],
    reviews: [
      {
        id: 'rev-althair-1',
        author: 'Shafqat Zaman',
        city: 'Dhaka',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '3 weeks ago',
        comment:
          'Bought the 10 ml decant first and came back for the full 100 ml presentation. Effortlessly refined vanilla.',
        longevityNote: '11 hrs on collar',
      },
    ],
  },
  'xerjoff-xj-1861-naxos': {
    summaryTagline:
      'Sicilian bergamot and lavender drizzled with golden honey, cinnamon, and velvety tobacco leaf.',
    notePyramid: {
      top: [
        { name: 'Lavender', category: 'Aromatic' },
        { name: 'Bergamot', category: 'Citrus' },
        { name: 'Lemon', category: 'Citrus' },
      ],
      heart: [
        { name: 'Wild Honey', category: 'Gourmand' },
        { name: 'Cinnamon', category: 'Spicy' },
        { name: 'Cashmeran', category: 'Woody' },
        { name: 'Jasmine Sambac', category: 'Floral' },
      ],
      base: [
        { name: 'Tobacco Leaf', category: 'Aromatic' },
        { name: 'Vanilla Bean', category: 'Vanilla' },
        { name: 'Tonka Bean', category: 'Vanilla' },
      ],
    },
    performance: {
      longevityLabel: '12+ Hours',
      longevityScore: 5,
      sillageLabel: 'Strong Projection',
      sillageScore: 5,
      bestSeason: 'Autumn & Winter',
      bestTime: 'Evening & Celebrations',
    },
    storyParagraphs: [
      'Inspired by the sunlit heritage of Sicily, Naxos balances sparkling citrus and aromatic lavender against opulent honeyed tobacco and warm tonka bean.',
      'Rich, golden, and unforgettable—each bottle arrives in Xerjoff’s signature presentation.',
    ],
    reviews: [
      {
        id: 'rev-naxos-1',
        author: 'Adnan Kabir',
        city: 'Dhaka',
        rating: 5,
        verifiedSizeMl: 100,
        dateLabel: '2 weeks ago',
        comment:
          'Honey and tobacco done to absolute perfection. Authentic Xerjoff coffret with zero transit damage via Ruvlora courier.',
        longevityNote: '12+ hrs persistent aura',
      },
    ],
  },
};

const NOTE_FAMILY_MAP: Record<string, FragranceNotePyramid> = {
  Citrus: {
    top: [
      { name: 'Calabrian Bergamot', category: 'Citrus' },
      { name: 'Blood Mandarin', category: 'Citrus' },
    ],
    heart: [{ name: 'Neroli Blossom', category: 'Floral' }],
    base: [{ name: 'White Cedar', category: 'Woody' }],
  },
  Floral: {
    top: [{ name: 'Pink Peony', category: 'Floral' }],
    heart: [
      { name: 'Damask Rose', category: 'Floral' },
      { name: 'Jasmine Sambac', category: 'Floral' },
    ],
    base: [{ name: 'Silky Musk', category: 'Musk' }],
  },
  Spicy: {
    top: [
      { name: 'Cardamom', category: 'Spicy' },
      { name: 'Pink Pepper', category: 'Spicy' },
    ],
    heart: [{ name: 'Nutmeg', category: 'Spicy' }],
    base: [{ name: 'Labdanum', category: 'Amber' }],
  },
  Woody: {
    top: [{ name: 'Cypress Leaf', category: 'Aromatic' }],
    heart: [{ name: 'Cashmere Wood', category: 'Woody' }],
    base: [
      { name: 'Sandalwood', category: 'Woody' },
      { name: 'Haitian Vetiver', category: 'Woody' },
    ],
  },
  Amber: {
    top: [{ name: 'Elemi Resin', category: 'Amber' }],
    heart: [{ name: 'Golden Amber', category: 'Amber' }],
    base: [{ name: 'Benzoin Tears', category: 'Amber' }],
  },
  Vanilla: {
    top: [{ name: 'Almond Blossom', category: 'Floral' }],
    heart: [{ name: 'Madagascar Vanilla', category: 'Vanilla' }],
    base: [{ name: 'Roasted Tonka Bean', category: 'Vanilla' }],
  },
  Gourmand: {
    top: [{ name: 'Spiced Pear', category: 'Fruity' }],
    heart: [{ name: 'Caramelized Praline', category: 'Gourmand' }],
    base: [{ name: 'Warm Cacao', category: 'Gourmand' }],
  },
  Musk: {
    top: [{ name: 'Iris Mist', category: 'Floral' }],
    heart: [{ name: 'Ambrette Seed', category: 'Musk' }],
    base: [{ name: 'Clean Skin Musk', category: 'Musk' }],
  },
  Oud: {
    top: [{ name: 'Saffron Threads', category: 'Spicy' }],
    heart: [{ name: 'Smoked Leather', category: 'Woody' }],
    base: [{ name: 'Aged Cambodian Oud', category: 'Oud' }],
  },
  Fresh: {
    top: [{ name: 'Crushed Mint', category: 'Fresh' }],
    heart: [{ name: 'Sea Salt Breeze', category: 'Fresh' }],
    base: [{ name: 'Mineral Ambroxan', category: 'Amber' }],
  },
};

function buildNotePyramidFromTags(tags: readonly string[]): FragranceNotePyramid {
  const top: FragranceNoteItem[] = [];
  const heart: FragranceNoteItem[] = [];
  const base: FragranceNoteItem[] = [];

  for (const tag of tags) {
    const mapped = NOTE_FAMILY_MAP[tag];
    if (!mapped) {
      continue;
    }
    for (const item of mapped.top) {
      if (!top.some((n) => n.name === item.name)) top.push(item);
    }
    for (const item of mapped.heart) {
      if (!heart.some((n) => n.name === item.name)) heart.push(item);
    }
    for (const item of mapped.base) {
      if (!base.some((n) => n.name === item.name)) base.push(item);
    }
  }

  return {
    top: top.length > 0 ? top.slice(0, 4) : [{ name: 'Bergamot', category: 'Citrus' }],
    heart: heart.length > 0 ? heart.slice(0, 3) : [{ name: 'Golden Amber', category: 'Amber' }],
    base:
      base.length > 0
        ? base.slice(0, 4)
        : [
            { name: 'Sandalwood', category: 'Woody' },
            { name: 'Cashmere Musk', category: 'Musk' },
          ],
  };
}

function buildSkuCode(slug: string, sizeMl: number): string {
  const clean = slug
    .split('-')
    .slice(0, 3)
    .map((part) => part.slice(0, 3).toUpperCase())
    .join('');
  return `RV-${clean}-${sizeMl}ML`;
}

function buildVariants(
  slug: string,
  sizesMl: readonly number[],
  defaultSizeMl: number,
  basePriceBdt: number,
  compareAtPriceBdt?: number,
): readonly ProductVariant[] {
  const safeBaseSize = defaultSizeMl > 0 ? defaultSizeMl : 100;
  const discountRatio =
    compareAtPriceBdt && compareAtPriceBdt > basePriceBdt
      ? compareAtPriceBdt / basePriceBdt
      : undefined;

  return sizesMl.map((sizeMl, index) => {
    let priceBdt = basePriceBdt;
    if (sizeMl !== safeBaseSize) {
      if (sizeMl === 10) {
        priceBdt = Math.max(450, Math.round(((basePriceBdt / safeBaseSize) * 14.5) / 10) * 10);
      } else {
        const scale = Math.pow(sizeMl / safeBaseSize, 0.78);
        priceBdt = Math.round((basePriceBdt * scale) / 10) * 10;
      }
    }

    const variantCompareAt = discountRatio
      ? Math.round((priceBdt * discountRatio) / 10) * 10
      : undefined;

    const stockQuantity = sizeMl === 200 ? 0 : sizeMl === 150 ? 4 : index % 2 === 0 ? 14 : 8;

    return {
      id: `${slug}-${sizeMl}ml`,
      sizeMl,
      formatLabel: sizeMl <= 15 ? 'Travel Decant' : 'Full Bottle',
      sku: buildSkuCode(slug, sizeMl),
      priceBdt,
      ...(variantCompareAt !== undefined ? { compareAtPriceBdt: variantCompareAt } : {}),
      stockQuantity,
    };
  });
}

function buildGalleryImages(
  name: string,
  primarySrc: string,
  primaryAlt: string,
): readonly ProductGalleryImage[] {
  const secondarySrc = primarySrc.includes('rayhaan')
    ? '/products/product-luquid-brun-french-avenue.webp'
    : '/products/product-rayhaan-lion.webp';

  return [
    {
      id: 'view-bottle',
      src: primarySrc,
      alt: primaryAlt,
      caption: `${name} — Primary Studio Bottle`,
    },
    {
      id: 'view-atomizer',
      src: primarySrc,
      alt: `${name} precision atomizer and cap detail`,
      caption: 'Precision Atomizer & Cap Finish',
    },
    {
      id: 'view-box',
      src: secondarySrc,
      alt: `${name} sealed presentation and batch stamp`,
      caption: 'Sealed Box & Batch Code Verification',
    },
    {
      id: 'view-atelier',
      src: primarySrc,
      alt: `${name} editorial flat-lay presentation`,
      caption: 'Ruvlora Curated Presentation',
    },
  ];
}

function buildDefaultReviews(name: string, defaultSizeMl: number): readonly ProductReview[] {
  return [
    {
      id: `rev-${name.toLowerCase().replace(/\s+/g, '-')}-1`,
      author: 'Faisal Mahmud',
      city: 'Dhaka',
      rating: 5,
      verifiedSizeMl: defaultSizeMl,
      dateLabel: '2 weeks ago',
      comment: `Ordered ${name} with Cash on Delivery inside Dhaka. Arrived the next afternoon in sealed packaging with verifiable batch code and smooth projection.`,
      longevityNote: '8–10 hrs on skin',
    },
    {
      id: `rev-${name.toLowerCase().replace(/\s+/g, '-')}-2`,
      author: 'Nusrat Jahan',
      city: 'Chattogram',
      rating: 5,
      verifiedSizeMl: defaultSizeMl,
      dateLabel: '1 month ago',
      comment:
        'Authentic bottle, clean atomizer mist, and carefully bubble-wrapped for outside-Dhaka courier delivery. Will definitely reorder from Ruvlora.',
      longevityNote: '9+ hrs on clothes',
    },
  ];
}

function shopProductToDetail(product: ShopProduct): ProductDetail {
  const override = EDITORIAL_OVERRIDES[product.slug];
  const notePyramid = override?.notePyramid ?? buildNotePyramidFromTags(product.notes);

  const performance: FragrancePerformance = override?.performance ?? {
    longevityLabel:
      product.concentration === 'Extrait de Parfum' || product.concentration === 'Parfum'
        ? '10–12 Hours'
        : '8–10 Hours',
    longevityScore:
      product.concentration === 'Extrait de Parfum' || product.concentration === 'Parfum' ? 5 : 4,
    sillageLabel: product.season === 'winter' ? 'Strong Projection' : 'Moderate to Strong',
    sillageScore: 4,
    bestSeason:
      product.season === 'winter'
        ? 'Autumn & Winter'
        : product.season === 'summer'
          ? 'Spring & Summer'
          : 'All Season',
    bestTime: product.season === 'summer' ? 'Daytime & Office' : 'Evening & Occasions',
  };

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    brand: product.brand,
    brandSlug: product.brandSlug,
    category: product.category,
    categoryLabel: CATEGORY_LABELS[product.category],
    gender: product.gender,
    genderLabel: GENDER_LABELS[product.gender],
    concentration: product.concentration,
    concentrationLabel: CONCENTRATION_LABELS[product.concentration],
    notes: product.notes,
    notePyramid,
    performance,
    variants: buildVariants(
      product.slug,
      product.sizesMl,
      product.defaultSizeMl,
      product.priceBdt,
      product.compareAtPriceBdt,
    ),
    defaultSizeMl: product.defaultSizeMl,
    images: buildGalleryImages(product.name, product.imageSrc, product.imageAlt),
    summaryTagline:
      override?.summaryTagline ??
      `${CONCENTRATION_LABELS[product.concentration]} crafted around ${product.notes.slice(0, 3).join(', ').toLowerCase()} accords — 100% authentic.`,
    storyParagraphs: override?.storyParagraphs ?? [
      `${product.name} by ${product.brand} balances ${product.notes.slice(0, 2).join(' and ').toLowerCase()} nuances in an effortless ${CONCENTRATION_LABELS[product.concentration]} concentration suited for Bangladesh’s climate.`,
      'Sourced directly from authorized distributors and shipped sealed with nationwide Cash on Delivery across all 64 districts.',
    ],
    reviews: override?.reviews ?? buildDefaultReviews(product.name, product.defaultSizeMl),
  };
}

function inferNotesFromSummary(noteSummary?: string): readonly string[] {
  if (!noteSummary) {
    return ['Amber', 'Woody', 'Vanilla'];
  }
  const lower = noteSummary.toLowerCase();
  const matched: string[] = [];
  if (lower.includes('citrus') || lower.includes('bergamot') || lower.includes('orange')) {
    matched.push('Citrus');
  }
  if (
    lower.includes('rose') ||
    lower.includes('floral') ||
    lower.includes('peony') ||
    lower.includes('jasmine') ||
    lower.includes('iris')
  ) {
    matched.push('Floral');
  }
  if (lower.includes('cinnamon') || lower.includes('pepper') || lower.includes('saffron')) {
    matched.push('Spicy');
  }
  if (
    lower.includes('wood') ||
    lower.includes('cedar') ||
    lower.includes('vetiver') ||
    lower.includes('oakmoss')
  ) {
    matched.push('Woody');
  }
  if (lower.includes('amber') || lower.includes('labdanum') || lower.includes('ambroxan')) {
    matched.push('Amber');
  }
  if (lower.includes('vanilla') || lower.includes('tonka')) {
    matched.push('Vanilla');
  }
  if (lower.includes('praline') || lower.includes('caramel') || lower.includes('honey')) {
    matched.push('Gourmand');
  }
  if (lower.includes('musk')) {
    matched.push('Musk');
  }
  if (lower.includes('oud')) {
    matched.push('Oud');
  }
  return matched.length > 0 ? matched : ['Amber', 'Woody', 'Vanilla'];
}

interface ExtraHomepageSeed {
  readonly slug: string;
  readonly name: string;
  readonly brand: string;
  readonly gender: 'male' | 'female' | 'unisex';
  readonly priceBdt: number;
  readonly compareAtPriceBdt: number;
  readonly imageSrc: string;
  readonly noteSummary: string;
}

const IMG_LIQUID_BRUN = '/products/product-luquid-brun-french-avenue.webp';
const IMG_RAYHAAN_LION = '/products/product-rayhaan-lion.webp';

const EXTRA_HOMEPAGE_PRODUCTS: readonly ExtraHomepageSeed[] = [
  {
    slug: 'french-avenue-liquid-brun-elixir',
    name: 'French Avenue Liquid Brun Elixir',
    brand: 'French Avenue',
    gender: 'male',
    priceBdt: 2950,
    compareAtPriceBdt: 3450,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Saffron · Madagascar Vanilla · Smoked Amber',
  },
  {
    slug: 'rayhaan-lion-intense',
    name: 'Rayhaan Lion Intense',
    brand: 'Rayhaan',
    gender: 'male',
    priceBdt: 3290,
    compareAtPriceBdt: 3800,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Black Pepper · Smoked Leather · Dark Oud',
  },
  {
    slug: 'french-avenue-amber-brun',
    name: 'French Avenue Amber Brun',
    brand: 'French Avenue',
    gender: 'male',
    priceBdt: 2850,
    compareAtPriceBdt: 3300,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Blood Orange · Labdanum · Sandalwood',
  },
  {
    slug: 'rayhaan-imperium-lion',
    name: 'Rayhaan Imperium Lion',
    brand: 'Rayhaan',
    gender: 'unisex',
    priceBdt: 3250,
    compareAtPriceBdt: 3750,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Bergamot · Spiced Amber · Cedarwood',
  },
  {
    slug: 'french-avenue-bourbon-brun',
    name: 'French Avenue Bourbon Brun',
    brand: 'French Avenue',
    gender: 'unisex',
    priceBdt: 2790,
    compareAtPriceBdt: 3250,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Bourbon Vanilla · Cinnamon · Guaiac Wood',
  },
  {
    slug: 'rayhaan-nocturne-gold',
    name: 'Rayhaan Nocturne Gold',
    brand: 'Rayhaan',
    gender: 'unisex',
    priceBdt: 3390,
    compareAtPriceBdt: 3900,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Saffron · Golden Amber · Sandalwood',
  },
  {
    slug: 'rayhaan-nocturne-oud',
    name: 'Rayhaan Nocturne Oud',
    brand: 'Rayhaan',
    gender: 'male',
    priceBdt: 3590,
    compareAtPriceBdt: 4100,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Pink Pepper · Cambodian Oud · Vetiver',
  },
  {
    slug: 'french-avenue-bourbon-leather',
    name: 'French Avenue Bourbon Leather',
    brand: 'French Avenue',
    gender: 'male',
    priceBdt: 3350,
    compareAtPriceBdt: 3850,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Cognac · Suede Leather · Oakmoss',
  },
  {
    slug: 'rayhaan-imperium-bergamot',
    name: 'Rayhaan Imperium Bergamot',
    brand: 'Rayhaan',
    gender: 'male',
    priceBdt: 2650,
    compareAtPriceBdt: 3100,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Calabrian Bergamot · Sage · Ambroxan',
  },
  {
    slug: 'french-avenue-spiced-vanilla-reserve',
    name: 'French Avenue Spiced Vanilla Reserve',
    brand: 'French Avenue',
    gender: 'unisex',
    priceBdt: 3050,
    compareAtPriceBdt: 3550,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Cinnamon · Madagascar Vanilla · Amber',
  },
  {
    slug: 'rayhaan-velvet-oud',
    name: 'Rayhaan Velvet Oud',
    brand: 'Rayhaan',
    gender: 'unisex',
    priceBdt: 3550,
    compareAtPriceBdt: 4100,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Smoked Oud · Rose · Golden Amber',
  },
  {
    slug: 'french-avenue-smoked-praline',
    name: 'French Avenue Smoked Praline',
    brand: 'French Avenue',
    gender: 'unisex',
    priceBdt: 2890,
    compareAtPriceBdt: 3400,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Roasted Praline · Tonka Bean · Guaiac Wood',
  },
  {
    slug: 'rayhaan-royal-ambergris',
    name: 'Rayhaan Royal Ambergris',
    brand: 'Rayhaan',
    gender: 'unisex',
    priceBdt: 3650,
    compareAtPriceBdt: 4200,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Ambergris · Bergamot · White Cedar',
  },
  {
    slug: 'french-avenue-velvet-rose',
    name: 'French Avenue Velvet Rose',
    brand: 'French Avenue',
    gender: 'female',
    priceBdt: 2890,
    compareAtPriceBdt: 3400,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Damask Rose · White Musk · Pink Peony',
  },
  {
    slug: 'rayhaan-blush-vanilla',
    name: 'Rayhaan Blush Vanilla',
    brand: 'Rayhaan',
    gender: 'female',
    priceBdt: 2750,
    compareAtPriceBdt: 3200,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Madagascar Vanilla · Praline · Tonka Bean',
  },
  {
    slug: 'french-avenue-amber-silk',
    name: 'French Avenue Amber Silk',
    brand: 'French Avenue',
    gender: 'female',
    priceBdt: 3250,
    compareAtPriceBdt: 3750,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Golden Amber · Jasmine Sambac · Cashmere Wood',
  },
  {
    slug: 'rayhaan-iris-nocturne',
    name: 'Rayhaan Iris Nocturne',
    brand: 'Rayhaan',
    gender: 'female',
    priceBdt: 2990,
    compareAtPriceBdt: 3500,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Orris Butter · Bergamot · Powdery Musk',
  },
  {
    slug: 'french-avenue-caramel-suede',
    name: 'French Avenue Caramel Suede',
    brand: 'French Avenue',
    gender: 'female',
    priceBdt: 3100,
    compareAtPriceBdt: 3600,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Salted Caramel · Almond Blossom · Sandalwood',
  },
  {
    slug: 'rayhaan-saffron-veil',
    name: 'Rayhaan Saffron Veil',
    brand: 'Rayhaan',
    gender: 'female',
    priceBdt: 3490,
    compareAtPriceBdt: 4050,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Red Saffron · Turkish Rose · Ambergris',
  },
  {
    slug: 'french-avenue-peony-lumiere',
    name: 'French Avenue Peony Lumière',
    brand: 'French Avenue',
    gender: 'female',
    priceBdt: 2690,
    compareAtPriceBdt: 3150,
    imageSrc: IMG_LIQUID_BRUN,
    noteSummary: 'Lychee · Pink Peony · Sheer Cedar',
  },
  {
    slug: 'rayhaan-honeyed-oud',
    name: 'Rayhaan Honeyed Oud',
    brand: 'Rayhaan',
    gender: 'female',
    priceBdt: 3350,
    compareAtPriceBdt: 3900,
    imageSrc: IMG_RAYHAAN_LION,
    noteSummary: 'Wild Honey · Orange Blossom · Soft Oud',
  },
];

function extraSeedToDetail(seed: ExtraHomepageSeed): ProductDetail {
  const notes = inferNotesFromSummary(seed.noteSummary);
  const brandSlug =
    BRAND_SLUG_OVERRIDES[seed.brand] ?? seed.brand.toLowerCase().replace(/\s+/g, '-');
  const concentration: ShopConcentration = seed.name.toLowerCase().includes('elixir')
    ? 'Extrait de Parfum'
    : 'EDP';

  const syntheticShopProduct: ShopProduct = {
    id: `home-${seed.slug}`,
    name: seed.name,
    slug: seed.slug,
    brand: seed.brand,
    brandSlug,
    category: 'middle-eastern',
    gender: seed.gender,
    concentration,
    sizesMl: [10, 50, 100],
    defaultSizeMl: 100,
    notes,
    season: 'all-season',
    popularityScore: 80,
    priceBdt: seed.priceBdt,
    compareAtPriceBdt: seed.compareAtPriceBdt,
    imageSrc: seed.imageSrc,
    imageAlt: `${seed.name} perfume bottle`,
  };

  return shopProductToDetail(syntheticShopProduct);
}

const PRODUCT_DETAIL_MAP: ReadonlyMap<string, ProductDetail> = (() => {
  const map = new Map<string, ProductDetail>();

  for (const product of SHOP_CATALOG_PRODUCTS) {
    map.set(product.slug, shopProductToDetail(product));
  }

  for (const seed of EXTRA_HOMEPAGE_PRODUCTS) {
    if (!map.has(seed.slug)) {
      map.set(seed.slug, extraSeedToDetail(seed));
    }
  }

  return map;
})();

export function getProductDetailBySlug(slug: string): ProductDetail | null {
  return PRODUCT_DETAIL_MAP.get(slug) ?? null;
}

export function getAllProductDetailSlugs(): string[] {
  return Array.from(PRODUCT_DETAIL_MAP.keys());
}

export function getSimilarProducts(
  product: Pick<ProductDetail, 'slug' | 'category' | 'gender' | 'notes'>,
  limit = 4,
): readonly ShopProduct[] {
  const scored = SHOP_CATALOG_PRODUCTS.filter((candidate) => candidate.slug !== product.slug)
    .map((candidate) => {
      let score = 0;
      if (candidate.category === product.category) score += 3;
      if (candidate.gender === product.gender) score += 2;
      for (const note of candidate.notes) {
        if (product.notes.includes(note)) score += 2;
      }
      return { candidate, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.candidate.popularityScore - a.candidate.popularityScore;
    });

  return scored.slice(0, limit).map((entry) => entry.candidate);
}
