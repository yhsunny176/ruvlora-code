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

export default function StorefrontHomePage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--color-surface-background)]">
      <StorefrontHeader cartItemCount={3} />
      <MenuNavBar activeId="home" />
      <main className="w-full flex-1">
        <HeroBanner />
        <BrandLogoMarquee />
        <BestSellingSection />
        <SeasonalFragrancesSection />
        <TextSection />
        <OurServicesSection />
        <MenCollectionSection />
        <PromotionBannerSection />
        <WomenCollectionSection />
      </main>
      <StorefrontFooter />
    </div>
  );
}
