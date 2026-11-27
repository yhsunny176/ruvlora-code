import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ImageGallery } from '@/components/product/image-gallery';
import { NotePyramid } from '@/components/product/note-pyramid';
import { ProductDetailsAccordion } from '@/components/product/product-details-accordion';
import { ProductReviews } from '@/components/product/product-reviews';
import { SimilarProducts } from '@/components/product/similar-products';
import { VariantPicker } from '@/components/product/variant-picker';
import {
  getAllProductDetailSlugs,
  getProductDetailBySlug,
  getSimilarProducts,
} from '@/lib/product-details';
import { SHOP_CATALOG_PRODUCTS } from '@/lib/shop-catalog';

describe('Task 4.3a & 4.3b — /product/[slug] Fragrance Product Detail Page', () => {
  it('resolves all catalog slugs plus homepage slugs and returns null for unknown slugs', () => {
    for (const item of SHOP_CATALOG_PRODUCTS) {
      const detail = getProductDetailBySlug(item.slug);
      expect(detail).not.toBeNull();
      expect(detail?.slug).toBe(item.slug);
      expect(detail?.variants.length).toBe(item.sizesMl.length);
    }

    const homepageSlugs = [
      'french-avenue-liquid-brun-elixir',
      'rayhaan-lion-intense',
      'french-avenue-velvet-rose',
      'rayhaan-blush-vanilla',
    ];
    for (const slug of homepageSlugs) {
      expect(getProductDetailBySlug(slug)).not.toBeNull();
    }

    expect(getAllProductDetailSlugs().length).toBeGreaterThanOrEqual(SHOP_CATALOG_PRODUCTS.length);
    expect(getProductDetailBySlug('non-existent-perfume-slug')).toBeNull();
  });

  it('pre-renders the RSC Fragrance Note Pyramid with Top, Heart, Base tiers & performance metrics', () => {
    const product = getProductDetailBySlug('french-avenue-liquid-brun')!;
    const html = renderToStaticMarkup(
      <NotePyramid
        pyramid={product.notePyramid}
        performance={product.performance}
        productName={product.name}
      />,
    );

    expect(html).toContain('data-note-pyramid="true"');
    expect(html).toContain('Olfactory Pyramid');
    expect(html).toContain('Top Notes');
    expect(html).toContain('Heart Notes');
    expect(html).toContain('Base Notes');
    expect(html).toContain('Ceylon Cinnamon');
    expect(html).toContain('Bourbon Vanilla');
    expect(html).toContain('Roasted Praline');
    expect(html).toContain('Spicy');
    expect(html).toContain('Gourmand');
    expect(html).toContain('10–12 Hours');
  });

  it('renders ImageGallery with eager LCP main image, discount badge, favourite toggle, and thumbnails', () => {
    const product = getProductDetailBySlug('afnan-supremacy-collectors-edition')!;
    const html = renderToStaticMarkup(
      <ImageGallery images={product.images} productName={product.name} discountPercent={17} />,
    );

    expect(html).toContain('data-product-gallery="true"');
    expect(html).toContain('loading="eager"');
    expect(html).toContain('17% Off');
    expect(html).toContain('data-favorite-btn="true"');
    expect(html).toContain('aria-label="Previous product image"');
    expect(html).toContain('aria-label="Next product image"');
    expect(html).toContain('1 / 4');
  });

  it('renders VariantPicker with bottle sizes, BDT pricing, stock status, WhatsApp CTA, and BD COD rates', () => {
    const product = getProductDetailBySlug('french-avenue-liquid-brun')!;
    const html = renderToStaticMarkup(<VariantPicker product={product} />);

    expect(html).toContain('data-variant-picker="true"');
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('10 ml');
    expect(html).toContain('50 ml');
    expect(html).toContain('100 ml');
    expect(html).toContain('Travel Decant');
    expect(html).toContain('Full Bottle');
    expect(html).toContain('৳ 2,750');
    expect(html).toContain('In Stock · Ready to Ship');
    expect(html).toContain('Add to Cart');
    expect(html).toContain('Buy Now');
    expect(html).toContain('Order on WhatsApp');
    expect(html).toContain('https://wa.me/8801751832763');
    expect(html).toContain('Inside Dhaka');
    expect(html).toContain('৳80');
  });

  it('renders pure RSC ProductDetailsAccordion, ProductReviews, and SimilarProducts cleanly', () => {
    const product = getProductDetailBySlug('rayhaan-lion')!;
    const similar = getSimilarProducts(product, 4);

    const accordionHtml = renderToStaticMarkup(<ProductDetailsAccordion product={product} />);
    expect(accordionHtml).toContain('Fragrance Specifications');
    expect(accordionHtml).toContain('The Scent Story');
    expect(accordionHtml).toContain('Delivery, COD &amp; Authenticity FAQ');
    expect(accordionHtml).toContain('<details');

    const reviewsHtml = renderToStaticMarkup(
      <ProductReviews
        initialReviews={product.reviews}
        productName={product.name}
        defaultSizeMl={product.defaultSizeMl}
      />,
    );
    expect(reviewsHtml).toContain('Reviews');
    expect(reviewsHtml).toContain('Imran Hossain');
    expect(reviewsHtml).toContain('Leave a Review');

    const similarHtml = renderToStaticMarkup(
      <SimilarProducts products={similar} categoryHref={`/shop?category=${product.category}`} />,
    );
    expect(similar).toHaveLength(4);
    expect(similar.every((s) => s.slug !== product.slug)).toBe(true);
    expect(similarHtml).toContain('Similar Fragrances You May Like');
    expect(similarHtml).toContain('data-shop-product-card="true"');
  });
});
