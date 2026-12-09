import * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { fetchBrandsMenu } from '@/lib/brands-menu';
import { fetchHeroBadges, fetchMenuNavItems } from '@/lib/site-content';
import { HeroBanner } from '@/components/home/hero-banner';
import { BrandLogoMarquee } from '@/components/home/brand-logo-marquee';
import { BestSellingSection } from '@/components/home/best-selling-section';
import { SeasonalFragrancesSection } from '@/components/home/seasonal-fragrances-section';
import { TextSection } from '@/components/home/text-section';
import { OurServicesSection } from '@/components/home/our-services-section';
import { MenCollectionSection } from '@/components/home/men-collection-section';
import { PromotionBannerSection } from '@/components/home/promotion-banner-section';
import { WomenCollectionSection } from '@/components/home/women-collection-section';
import { CollectionComingSoon } from '@/components/home/collection-coming-soon';
import { StorefrontFooter } from '@/components/layout/footer';
import { fetchMarqueeBrands } from '@/lib/storefront-brands';
import { fetchHomeCatalog, isHomeCatalogEmpty } from '@/lib/home-catalog';
import { fetchHeroSlides, fetchPromotionBanners } from '@/lib/hero-banners';

export default async function StorefrontHomePage(): Promise<React.JSX.Element> {
  // Product sections show live catalog data only; a section with nothing to show is hidden.
  const [marqueeBrands, home, brandsMenu, liveSlides, heroBadges, promotions] = await Promise.all([
    fetchMarqueeBrands(),
    fetchHomeCatalog(),
    fetchBrandsMenu(),
    fetchHeroSlides(),
    fetchHeroBadges(),
    fetchPromotionBanners(),
  ]);

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar items={await fetchMenuNavItems()} activeId="home" brandsMenu={brandsMenu} />
      <main className="w-full flex-1">
        {/* null = API unreachable: HeroBanner keeps its built-in slides. [] = none live: hidden. */}
        {liveSlides === null ? (
          <HeroBanner />
        ) : liveSlides.length > 0 ? (
          <HeroBanner slides={liveSlides} />
        ) : null}
        {marqueeBrands.length > 0 ? <BrandLogoMarquee brands={marqueeBrands} /> : null}
        {isHomeCatalogEmpty(home) ? <CollectionComingSoon /> : null}
        {home.bestSelling.length > 0 ? <BestSellingSection products={home.bestSelling} /> : null}
        {home.winter.length > 0 ? <SeasonalFragrancesSection products={home.winter} /> : null}
        <TextSection />
        <OurServicesSection pillars={heroBadges} />
        {home.men.length > 0 ? <MenCollectionSection products={home.men} /> : null}
        {/* Same rule as the hero: null keeps the built-in banner, [] hides it, else first live. */}
        {promotions === null ? (
          <PromotionBannerSection />
        ) : promotions[0] ? (
          <PromotionBannerSection {...promotions[0]} />
        ) : null}
        {home.women.length > 0 ? <WomenCollectionSection products={home.women} /> : null}
      </main>
      <StorefrontFooter />
    </div>
  );
}
