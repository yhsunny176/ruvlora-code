import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { StorefrontFooter } from '@/components/layout/footer';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { fetchBrandsMenu } from '@/lib/brands-menu';
import { fetchMenuNavItems, fetchVariantTypeCopy } from '@/lib/site-content';
import { ImageGallery } from '@/components/product/image-gallery';
import { NotePyramid } from '@/components/product/note-pyramid';
import { ProductDetailAnimator } from '@/components/product/product-detail-animator';
import { ProductDetailsAccordion } from '@/components/product/product-details-accordion';
import { ProductReviews } from '@/components/product/product-reviews';
import { SimilarProducts } from '@/components/product/similar-products';
import { VariantPicker } from '@/components/product/variant-picker';
import { fetchCatalogProduct, fetchProductReviews } from '@/lib/catalog-api';
import type { CatalogProductDetail } from '@/lib/catalog-mappers';
import { toProductDetailView } from '@/lib/product-detail-view';

export interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

/** One API call per request, shared by `generateMetadata` and the page. */
const loadProduct = React.cache(async (slug: string): Promise<CatalogProductDetail | null> => {
  const result = await fetchCatalogProduct(slug);
  if (result.ok) return result.data;
  if (result.error === 'not_found') return null;
  // Anything else is an outage: let `error.tsx` render rather than claiming "not found".
  throw new Error(`Catalog product request failed: ${result.error}`);
});

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);

  if (!product) {
    return {
      title: 'Fragrance Not Found',
      description: 'The requested perfume could not be found in the Ruvlora catalog.',
    };
  }

  const description =
    product.seo.metaDescription ??
    `${product.shortDescription ?? product.name}. Shop 100% authentic ${product.brand} perfumes in Bangladesh with Cash on Delivery.`;
  const image = product.seo.ogImageUrl ?? product.images[0]?.src;

  return {
    title: product.seo.metaTitle ?? `${product.name} (${product.concentrationLabel})`,
    description,
    ...(product.seo.canonicalUrl ? { alternates: { canonical: product.seo.canonicalUrl } } : {}),
    ...(product.seo.noindex ? { robots: { index: false } } : {}),
    openGraph: {
      title: `${product.name} — Ruvlora`,
      description,
      images: image ? [{ url: image, alt: product.name }] : [],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps): Promise<React.JSX.Element> {
  const { slug } = await params;
  const [live, brandsMenu, reviewsResult, typeCopy] = await Promise.all([
    loadProduct(slug),
    fetchBrandsMenu(),
    fetchProductReviews(slug),
    fetchVariantTypeCopy(),
  ]);

  if (!live) {
    notFound();
  }

  const product = toProductDetailView(live);
  const similarProducts = live.related.slice(0, 4);
  const categoryHref = product.category ? `/shop?category=${product.category}` : '/shop';
  // A failed reviews call hides the block rather than claiming "no reviews yet".
  const reviews = reviewsResult.ok ? reviewsResult.data : null;

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar
        items={await fetchMenuNavItems()}
        activeId="all-perfumes"
        brandsMenu={brandsMenu}
      />

      <main className="w-full flex-1">
        <ProductDetailAnimator>
          {/* Breadcrumb & Generous Sales-Focused Upper Split */}
          <section className="mx-auto w-full max-w-[1440px] px-3 pt-6 pb-14 sm:px-6 sm:pt-8 sm:pb-16 md:px-8 lg:px-12 lg:pt-10 lg:pb-20 xl:px-20">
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
              {product.categoryLabel ? (
                <>
                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <Link
                    href={categoryHref}
                    className="hover:text-brand focus-visible:outline-focus transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {product.categoryLabel}
                  </Link>
                </>
              ) : null}
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <span aria-current="page" className="text-brand truncate font-medium">
                {product.name}
              </span>
            </nav>

            <div className="mt-6 grid grid-cols-1 gap-10 sm:mt-8 lg:grid-cols-12 lg:items-start lg:gap-14 xl:gap-16">
              <ImageGallery
                images={product.images}
                productName={product.name}
                className="lg:col-span-6"
              />

              <div className="flex flex-col lg:col-span-6">
                <VariantPicker product={product} typeCopy={typeCopy} />

                <NotePyramid
                  pyramid={product.notePyramid}
                  performance={product.performance}
                  className="mt-9"
                />
              </div>
            </div>
          </section>

          {/* Lower Details Split: Features / Description / FAQ (Left) + Reviews (Right) */}
          <section
            data-pdp-reveal="true"
            className="border-hairline mx-auto w-full max-w-[1440px] border-t px-3 py-14 sm:px-6 sm:py-16 md:px-8 lg:px-12 lg:py-20 xl:px-20"
          >
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-14 xl:gap-16">
              <ProductDetailsAccordion
                product={product}
                faqs={live.faqs}
                className={reviews ? 'lg:col-span-6' : 'lg:col-span-12'}
              />

              {reviews ? (
                <ProductReviews
                  reviews={reviews}
                  productSlug={product.slug}
                  productName={product.name}
                  className="lg:col-span-6"
                />
              ) : null}
            </div>
          </section>

          {/* Similar Perfumes Shelf */}
          <SimilarProducts products={similarProducts} categoryHref={categoryHref} />
        </ProductDetailAnimator>
      </main>

      <StorefrontFooter />
    </div>
  );
}
