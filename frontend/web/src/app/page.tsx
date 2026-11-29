import * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { HeroBanner } from '@/components/home/hero-banner';
import { BrandLogoMarquee } from '@/components/home/brand-logo-marquee';
import { BestSellingSection } from '@/components/home/best-selling-section';
import { SeasonalFragrancesSection } from '@/components/home/seasonal-fragrances-section';
import { TextSection } from '@/components/home/text-section';
import { OurServicesSection } from '@/components/home/our-services-section';
import { MenCollectionSection } from '@/components/home/men-collection-section';
import { PromotionBannerSection } from '@/components/home/promotion-banner-section';
import { WomenCollectionSection } from '@/components/home/women-collection-section';
import { StorefrontFooter } from '@/components/layout/footer';
import { fetchMarqueeBrands } from '@/lib/storefront-brands';
import { fetchHomeCatalog } from '@/lib/home-catalog';

export default async function StorefrontHomePage(): Promise<React.JSX.Element> {
  // Product sections show live catalog data only; a section with nothing to show is hidden.
  const [marqueeBrands, home] = await Promise.all([fetchMarqueeBrands(), fetchHomeCatalog()]);

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar activeId="home" />
      <main className="w-full flex-1">
        <HeroBanner />
        <BrandLogoMarquee brands={marqueeBrands} />
        {home.bestSelling.length > 0 ? <BestSellingSection products={home.bestSelling} /> : null}
        {home.winter.length > 0 ? <SeasonalFragrancesSection products={home.winter} /> : null}
        <TextSection />
        <OurServicesSection />
        {home.men.length > 0 ? <MenCollectionSection products={home.men} /> : null}
        <PromotionBannerSection />
        {home.women.length > 0 ? <WomenCollectionSection products={home.women} /> : null}
      </main>
      <StorefrontFooter />
    </div>
  );
}
