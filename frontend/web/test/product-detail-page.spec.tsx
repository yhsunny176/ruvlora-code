import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
}));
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

  it('pre-renders inline RSC Fragrance Notes with Top, Heart, Base tiers for purchase column', () => {
    const product = getProductDetailBySlug('french-avenue-liquid-brun')!;
    const html = renderToStaticMarkup(
      <NotePyramid pyramid={product.notePyramid} performance={product.performance} />,
    );

    expect(html).toContain('data-note-pyramid="true"');
    expect(html).toContain('Fragrance Notes');
    expect(html).toContain('Top Notes');
    expect(html).toContain('Heart Notes');
    expect(html).toContain('Base Notes');
    expect(html).toContain('Ceylon Cinnamon');
    expect(html).toContain('Bourbon Vanilla');
    expect(html).toContain('Roasted Praline');
    expect(html).toContain('10–12 Hours');
  });

  it('renders unobstructed ImageGallery with eager LCP bottle image, favourite toggle, and thumbnails', () => {
    const product = getProductDetailBySlug('afnan-supremacy-collectors-edition')!;
    const html = renderToStaticMarkup(
      <ImageGallery images={product.images} productName={product.name} />,
    );

    expect(html).toContain('data-product-gallery="true"');
    expect(html).toContain('loading="eager"');
    expect(html).toContain('data-favorite-btn="true"');
    expect(html).toContain('aria-label="Product angle thumbnails"');
    expect(html).not.toContain('1 / 4');
    expect(html).not.toContain('Previous product image');
  });

  it('renders sales-focused VariantPicker with high-contrast offer, savings, price, size chips, and CTAs', () => {
    const product = getProductDetailBySlug('french-avenue-liquid-brun')!;
    const html = renderToStaticMarkup(<VariantPicker product={product} />);

    expect(html).toContain('data-variant-picker="true"');
    expect(html).toContain('data-pdp-offer="true"');
    expect(html).toContain('17% OFF');
    expect(html).toContain('Save ৳550');
    expect(html).toContain('৳ 2,750');
    expect(html).toContain('৳ 3,300');
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('10 ml');
    expect(html).toContain('50 ml');
    expect(html).toContain('100 ml');
    expect(html).toContain('In Stock');
    expect(html).toContain('Add to Cart');
    expect(html).toContain('Buy Now');
    expect(html).toContain('Order on WhatsApp');
    expect(html).toContain('https://wa.me/8801751832763');
    expect(html).toContain('Inside Dhaka ৳80');
  });

  it('lists the product FAQs from the API before the store FAQs, as plain text', () => {
    const product = getProductDetailBySlug('rayhaan-lion')!;
    const html = renderToStaticMarkup(
      <ProductDetailsAccordion
        product={product}
        faqs={[
          {
            id: '11111111-1111-4111-8111-111111111111',
            question: 'How long does Rayhaan Lion last?',
            answer: 'Around 8 hours on skin.\nLonger on clothes. <b>bold</b>',
          },
        ]}
      />,
    );
    const productFaq = html.indexOf('How long does Rayhaan Lion last?');
    const storeFaq = html.indexOf('Are all bottles and decants 100% genuine?');
    expect(productFaq).toBeGreaterThan(-1);
    expect(storeFaq).toBeGreaterThan(productFaq);
    expect(html).toContain('whitespace-pre-line');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;');
    expect(html).not.toContain('<b>bold</b>');
  });

  it('keeps only the store FAQs when the product has none', () => {
    const product = getProductDetailBySlug('rayhaan-lion')!;
    const html = renderToStaticMarkup(<ProductDetailsAccordion product={product} faqs={[]} />);
    expect(html).toContain('Are all bottles and decants 100% genuine?');
    expect(html.match(/<dt/g)).toHaveLength(2);
  });

  it('quotes only the two real delivery zones in the store FAQ', () => {
    const product = getProductDetailBySlug('rayhaan-lion')!;
    const html = renderToStaticMarkup(<ProductDetailsAccordion product={product} faqs={[]} />);
    expect(html).toContain('Inside Dhaka (Dhaka district) ৳80');
    expect(html).toContain('Outside Dhaka (all other districts) ৳150');
    expect(html).not.toContain('Sub-Dhaka');
  });

  it('renders pure RSC Features/Description/FAQ accordions, prominent Reviews, and SimilarProducts', () => {
    const product = getProductDetailBySlug('rayhaan-lion')!;
    const similar = getSimilarProducts(product, 4);

    const accordionHtml = renderToStaticMarkup(<ProductDetailsAccordion product={product} />);
    expect(accordionHtml).toContain('Features');
    expect(accordionHtml).toContain('Description');
    expect(accordionHtml).toContain('FAQ');
    expect(accordionHtml).toContain('<details');

    const reviewsHtml = renderToStaticMarkup(
      <ProductReviews
        initialReviews={product.reviews}
        productName={product.name}
        defaultSizeMl={product.defaultSizeMl}
      />,
    );
    expect(reviewsHtml).toContain('Reviews');
    expect(reviewsHtml).toContain('4.9');
    expect(reviewsHtml).toContain('Verified · 100 ml');
    expect(reviewsHtml).toContain('Imran Hossain');
    expect(reviewsHtml).toContain('Bought This Perfume Recently?');
    expect(reviewsHtml).toContain('Leave a Review');

    const similarHtml = renderToStaticMarkup(
      <SimilarProducts products={similar} categoryHref={`/shop?category=${product.category}`} />,
    );
    expect(similar).toHaveLength(4);
    expect(similar.every((s) => s.slug !== product.slug)).toBe(true);
    expect(similarHtml).toContain('Similar Perfumes You May Like');
    expect(similarHtml).toContain('data-shop-product-card="true"');
  });
});
