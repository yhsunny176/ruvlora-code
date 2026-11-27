import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { StorefrontFooter } from '@/components/layout/footer';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { ImageGallery } from '@/components/product/image-gallery';
import { NotePyramid } from '@/components/product/note-pyramid';
import { ProductDetailAnimator } from '@/components/product/product-detail-animator';
import { ProductDetailsAccordion } from '@/components/product/product-details-accordion';
import { ProductReviews } from '@/components/product/product-reviews';
import { SimilarProducts } from '@/components/product/similar-products';
import { VariantPicker } from '@/components/product/variant-picker';
import {
  getAllProductDetailSlugs,
  getProductDetailBySlug,
  getSimilarProducts,
} from '@/lib/product-details';
import { getDiscountPercent } from '@/lib/shop-catalog';

export interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return getAllProductDetailSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductDetailBySlug(slug);

  if (!product) {
    return {
      title: 'Fragrance Not Found',
      description: 'The requested perfume could not be found in the Ruvlora catalog.',
    };
  }

  return {
    title: `${product.name} (${product.concentrationLabel})`,
    description: `${product.summaryTagline} Shop 100% authentic ${product.brand} perfumes in Bangladesh with Cash on Delivery.`,
    openGraph: {
      title: `${product.name} — Ruvlora`,
      description: product.summaryTagline,
      images: product.images[0] ? [{ url: product.images[0].src, alt: product.images[0].alt }] : [],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps): Promise<React.JSX.Element> {
  const { slug } = await params;
  const product = getProductDetailBySlug(slug);

  if (!product) {
    notFound();
  }

  const defaultVariant =
    product.variants.find((v) => v.sizeMl === product.defaultSizeMl) ?? product.variants[0]!;
  const discountPercent = getDiscountPercent(
    defaultVariant.priceBdt,
    defaultVariant.compareAtPriceBdt,
  );
  const similarProducts = getSimilarProducts(product, 4);

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader cartItemCount={3} />
      <MenuNavBar activeId="all-perfumes" />

      <main className="w-full flex-1">
        <ProductDetailAnimator>
          {/* Breadcrumb & Upper Hero Grid */}
          <section className="mx-auto w-full max-w-[1440px] px-3 pt-4 pb-12 sm:px-6 sm:pt-6 sm:pb-14 md:px-8 lg:px-12 lg:pt-7 lg:pb-16 xl:px-20">
            <nav
              aria-label="Breadcrumb"
              className="text-secondary flex flex-wrap items-center gap-1.5 font-sans text-[12.5px] sm:text-[13px]"
            >
              <Link
                href="/"
                className="hover:text-brand focus-visible:outline-focus transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Home
              </Link>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <Link
                href="/shop"
                className="hover:text-brand focus-visible:outline-focus transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Shop
              </Link>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <Link
                href={`/shop?category=${product.category}`}
                className="hover:text-brand focus-visible:outline-focus transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {product.categoryLabel}
              </Link>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <span aria-current="page" className="text-brand truncate font-medium">
                {product.name}
              </span>
            </nav>

            <div className="mt-5 grid grid-cols-1 gap-8 sm:mt-6 lg:grid-cols-12 lg:items-start lg:gap-12 xl:gap-14">
              <ImageGallery
                images={product.images}
                productName={product.name}
                discountPercent={discountPercent}
                className="lg:col-span-6"
              />

              <VariantPicker product={product} className="lg:col-span-6" />
            </div>
          </section>

          {/* 100% RSC Olfactory Note Pyramid & Performance */}
          <NotePyramid
            pyramid={product.notePyramid}
            performance={product.performance}
            productName={product.name}
          />

          {/* Lower Details Grid: RSC Specifications / Story / COD FAQ + Reviews */}
          <section
            data-pdp-reveal="true"
            className="mx-auto w-full max-w-[1440px] px-3 py-12 sm:px-6 sm:py-16 md:px-8 lg:px-12 lg:py-20 xl:px-20"
          >
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12 xl:gap-14">
              <ProductDetailsAccordion product={product} className="lg:col-span-6" />

              <ProductReviews
                initialReviews={product.reviews}
                productName={product.name}
                defaultSizeMl={product.defaultSizeMl}
                className="lg:col-span-6"
              />
            </div>
          </section>

          {/* Similar Fragrances Shelf */}
          <SimilarProducts
            products={similarProducts}
            categoryHref={`/shop?category=${product.category}`}
          />
        </ProductDetailAnimator>
      </main>

      <StorefrontFooter />
    </div>
  );
}
