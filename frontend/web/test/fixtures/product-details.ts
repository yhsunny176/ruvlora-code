// Test-only product detail samples (the storefront renders live API data only).
import type { ShopCardProduct } from '@/components/shop/shop-product-card';
import type { ProductDetail } from '@/lib/product-details';

export const LIQUID_BRUN_DETAIL: ProductDetail = {
  id: 'shop-french-avenue-liquid-brun',
  name: 'French Avenue Liquid Brun',
  slug: 'french-avenue-liquid-brun',
  brand: 'French Avenue',
  brandSlug: 'french-avenue',
  category: 'middle-eastern',
  categoryLabel: 'Middle Eastern',
  gender: 'unisex',
  genderLabel: 'Unisex',
  concentration: 'EDP',
  concentrationLabel: 'Eau de Parfum',
  notes: ['Vanilla', 'Spicy', 'Gourmand', 'Woody'],
  notePyramid: {
    top: [
      {
        name: 'Ceylon Cinnamon',
        category: 'Spicy',
      },
      {
        name: 'Cardamom Pod',
        category: 'Spicy',
      },
      {
        name: 'Orange Blossom',
        category: 'Floral',
      },
      {
        name: 'Calabrian Bergamot',
        category: 'Citrus',
      },
    ],
    heart: [
      {
        name: 'Bourbon Vanilla',
        category: 'Vanilla',
      },
      {
        name: 'Elemi Resin',
        category: 'Amber',
      },
    ],
    base: [
      {
        name: 'Roasted Praline',
        category: 'Gourmand',
      },
      {
        name: 'Guaiac Wood',
        category: 'Woody',
      },
      {
        name: 'Ambroxan',
        category: 'Amber',
      },
      {
        name: 'Cashmere Musk',
        category: 'Musk',
      },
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
  variants: [
    {
      id: 'french-avenue-liquid-brun-10ml',
      sizeMl: 10,
      formatLabel: 'Travel Decant',
      sku: 'RV-FREAVELIQ-10ML',
      priceBdt: 450,
      compareAtPriceBdt: 540,
      stockQuantity: 14,
    },
    {
      id: 'french-avenue-liquid-brun-50ml',
      sizeMl: 50,
      formatLabel: 'Full Bottle',
      sku: 'RV-FREAVELIQ-50ML',
      priceBdt: 1600,
      compareAtPriceBdt: 1920,
      stockQuantity: 8,
    },
    {
      id: 'french-avenue-liquid-brun-100ml',
      sizeMl: 100,
      formatLabel: 'Full Bottle',
      sku: 'RV-FREAVELIQ-100ML',
      priceBdt: 2750,
      compareAtPriceBdt: 3300,
      stockQuantity: 14,
    },
  ],
  defaultSizeMl: 100,
  images: [
    {
      id: 'view-bottle',
      src: '/products/product-luquid-brun-french-avenue.webp',
      alt: 'French Avenue Liquid Brun Eau de Parfum bottle',
      caption: 'French Avenue Liquid Brun — Primary Studio Bottle',
    },
    {
      id: 'view-atomizer',
      src: '/products/product-luquid-brun-french-avenue.webp',
      alt: 'French Avenue Liquid Brun precision atomizer and cap detail',
      caption: 'Precision Atomizer & Cap Finish',
    },
    {
      id: 'view-box',
      src: '/products/product-rayhaan-lion.webp',
      alt: 'French Avenue Liquid Brun sealed presentation and batch stamp',
      caption: 'Sealed Box & Batch Code Verification',
    },
    {
      id: 'view-atelier',
      src: '/products/product-luquid-brun-french-avenue.webp',
      alt: 'French Avenue Liquid Brun editorial flat-lay presentation',
      caption: 'Ruvlora Curated Presentation',
    },
  ],
  summaryTagline:
    'Velvety Ceylon cinnamon and bourbon vanilla draped over warm elemi resin and roasted praline.',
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
};

export const AFNAN_SUPREMACY_DETAIL: ProductDetail = {
  id: 'shop-afnan-supremacy-collectors-edition',
  name: "Afnan Supremacy Collector's Edition",
  slug: 'afnan-supremacy-collectors-edition',
  brand: 'Afnan',
  brandSlug: 'afnan',
  category: 'middle-eastern',
  categoryLabel: 'Middle Eastern',
  gender: 'male',
  genderLabel: 'Men',
  concentration: 'EDP',
  concentrationLabel: 'Eau de Parfum',
  notes: ['Citrus', 'Woody', 'Amber', 'Musk'],
  notePyramid: {
    top: [
      {
        name: 'Pineapple',
        category: 'Fruity',
      },
      {
        name: 'Bergamot',
        category: 'Citrus',
      },
      {
        name: 'White Floral',
        category: 'Floral',
      },
      {
        name: 'Apple',
        category: 'Fruity',
      },
    ],
    heart: [
      {
        name: 'Orange Blossom',
        category: 'Floral',
      },
      {
        name: 'Birch',
        category: 'Woody',
      },
      {
        name: 'Amber',
        category: 'Amber',
      },
    ],
    base: [
      {
        name: 'Oakmoss',
        category: 'Woody',
      },
      {
        name: 'Musk',
        category: 'Musk',
      },
      {
        name: 'Ambergris',
        category: 'Amber',
      },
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
  variants: [
    {
      id: 'afnan-supremacy-collectors-edition-10ml',
      sizeMl: 10,
      formatLabel: 'Travel Decant',
      sku: 'RV-AFNSUPCOL-10ML',
      priceBdt: 770,
      compareAtPriceBdt: 930,
      stockQuantity: 14,
    },
    {
      id: 'afnan-supremacy-collectors-edition-100ml',
      sizeMl: 100,
      formatLabel: 'Full Bottle',
      sku: 'RV-AFNSUPCOL-100ML',
      priceBdt: 5300,
      compareAtPriceBdt: 6390,
      stockQuantity: 8,
    },
    {
      id: 'afnan-supremacy-collectors-edition-150ml',
      sizeMl: 150,
      formatLabel: 'Full Bottle',
      sku: 'RV-AFNSUPCOL-150ML',
      priceBdt: 7270,
      compareAtPriceBdt: 8770,
      stockQuantity: 4,
    },
  ],
  defaultSizeMl: 100,
  images: [
    {
      id: 'view-bottle',
      src: '/products/product-rayhaan-lion.webp',
      alt: "Afnan Supremacy Collector's Edition Eau de Parfum bottle",
      caption: "Afnan Supremacy Collector's Edition — Primary Studio Bottle",
    },
    {
      id: 'view-atomizer',
      src: '/products/product-rayhaan-lion.webp',
      alt: "Afnan Supremacy Collector's Edition precision atomizer and cap detail",
      caption: 'Precision Atomizer & Cap Finish',
    },
    {
      id: 'view-box',
      src: '/products/product-luquid-brun-french-avenue.webp',
      alt: "Afnan Supremacy Collector's Edition sealed presentation and batch stamp",
      caption: 'Sealed Box & Batch Code Verification',
    },
    {
      id: 'view-atelier',
      src: '/products/product-rayhaan-lion.webp',
      alt: "Afnan Supremacy Collector's Edition editorial flat-lay presentation",
      caption: 'Ruvlora Curated Presentation',
    },
  ],
  summaryTagline:
    'Crisp bergamot and white florals grounded by smoked oakmoss, birch wood, and mineral ambergris.',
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
};

export const RAYHAAN_LION_DETAIL: ProductDetail = {
  id: 'shop-rayhaan-lion',
  name: 'Rayhaan Lion Eau de Parfum',
  slug: 'rayhaan-lion',
  brand: 'Rayhaan',
  brandSlug: 'rayhaan',
  category: 'middle-eastern',
  categoryLabel: 'Middle Eastern',
  gender: 'male',
  genderLabel: 'Men',
  concentration: 'EDP',
  concentrationLabel: 'Eau de Parfum',
  notes: ['Citrus', 'Spicy', 'Amber', 'Woody'],
  notePyramid: {
    top: [
      {
        name: 'Green Pear',
        category: 'Fruity',
      },
      {
        name: 'Wild Lavender',
        category: 'Aromatic',
      },
      {
        name: 'Crushed Mint',
        category: 'Fresh',
      },
      {
        name: 'Bergamot',
        category: 'Citrus',
      },
    ],
    heart: [
      {
        name: 'Cardamom',
        category: 'Spicy',
      },
      {
        name: 'Cinnamon Bark',
        category: 'Spicy',
      },
      {
        name: 'Clary Sage',
        category: 'Aromatic',
      },
    ],
    base: [
      {
        name: 'Black Vanilla',
        category: 'Vanilla',
      },
      {
        name: 'Golden Amber',
        category: 'Amber',
      },
      {
        name: 'Atlas Cedar',
        category: 'Woody',
      },
      {
        name: 'Patchouli',
        category: 'Woody',
      },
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
  variants: [
    {
      id: 'rayhaan-lion-10ml',
      sizeMl: 10,
      formatLabel: 'Travel Decant',
      sku: 'RV-RAYLIO-10ML',
      priceBdt: 460,
      compareAtPriceBdt: 530,
      stockQuantity: 14,
    },
    {
      id: 'rayhaan-lion-100ml',
      sizeMl: 100,
      formatLabel: 'Full Bottle',
      sku: 'RV-RAYLIO-100ML',
      priceBdt: 3150,
      compareAtPriceBdt: 3600,
      stockQuantity: 8,
    },
  ],
  defaultSizeMl: 100,
  images: [
    {
      id: 'view-bottle',
      src: '/products/product-rayhaan-lion.webp',
      alt: 'Rayhaan Lion black and gold medallion perfume bottle',
      caption: 'Rayhaan Lion Eau de Parfum — Primary Studio Bottle',
    },
    {
      id: 'view-atomizer',
      src: '/products/product-rayhaan-lion.webp',
      alt: 'Rayhaan Lion Eau de Parfum precision atomizer and cap detail',
      caption: 'Precision Atomizer & Cap Finish',
    },
    {
      id: 'view-box',
      src: '/products/product-luquid-brun-french-avenue.webp',
      alt: 'Rayhaan Lion Eau de Parfum sealed presentation and batch stamp',
      caption: 'Sealed Box & Batch Code Verification',
    },
    {
      id: 'view-atelier',
      src: '/products/product-rayhaan-lion.webp',
      alt: 'Rayhaan Lion Eau de Parfum editorial flat-lay presentation',
      caption: 'Ruvlora Curated Presentation',
    },
  ],
  summaryTagline:
    'Vibrant pear and lavender spiced with cardamom over an addictive vanilla-mint and cedarwood core.',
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
};

const RAYHAAN_LION_SIMILAR_DATA = [
  {
    id: 'shop-afnan-supremacy-collectors-edition',
    name: "Afnan Supremacy Collector's Edition",
    slug: 'afnan-supremacy-collectors-edition',
    brand: 'Afnan',
    brandSlug: 'afnan',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 100, 150],
    defaultSizeMl: 100,
    notes: ['Citrus', 'Woody', 'Amber', 'Musk'],
    season: 'all-season',
    isBestSeller: true,
    isNewArrival: true,
    popularityScore: 99,
    priceBdt: 5300,
    compareAtPriceBdt: 6390,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: "Afnan Supremacy Collector's Edition Eau de Parfum bottle",
  },
  {
    id: 'shop-armaf-club-de-nuit-intense-man',
    name: 'Armaf Club de Nuit Intense Man',
    slug: 'armaf-club-de-nuit-intense-man',
    brand: 'Armaf',
    brandSlug: 'armaf',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'Parfum',
    sizesMl: [100, 150, 200],
    defaultSizeMl: 150,
    notes: ['Citrus', 'Woody', 'Musk'],
    season: 'all-season',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 95,
    priceBdt: 4850,
    compareAtPriceBdt: 5850,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Armaf Club de Nuit Intense Man Limited Edition bottle',
  },
  {
    id: 'shop-ahmed-al-maghribi-kaaf',
    name: 'Ahmed Al Maghribi Kaaf Extrait',
    slug: 'ahmed-al-maghribi-kaaf',
    brand: 'Ahmed Al Maghribi',
    brandSlug: 'ahmed-al-maghribi',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'Extrait de Parfum',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Fresh', 'Citrus', 'Woody', 'Musk'],
    season: 'summer',
    isBestSeller: true,
    isNewArrival: true,
    popularityScore: 92,
    priceBdt: 2450,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Ahmed Al Maghribi Kaaf Extrait bottle',
  },
  {
    id: 'shop-rasasi-hawas-ice',
    name: 'Rasasi Hawas Ice for Him',
    slug: 'rasasi-hawas-ice',
    brand: 'Rasasi',
    brandSlug: 'rasasi',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Fresh', 'Citrus', 'Amber', 'Musk'],
    season: 'summer',
    isBestSeller: true,
    isNewArrival: true,
    popularityScore: 91,
    priceBdt: 4200,
    compareAtPriceBdt: 5100,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rasasi Hawas Ice for Him perfume bottle',
  },
];

export const RAYHAAN_LION_SIMILAR: readonly ShopCardProduct[] = RAYHAAN_LION_SIMILAR_DATA;
