import * as React from 'react';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { fetchBrandsMenu } from '@/lib/brands-menu';
import { fetchFeaturedReviews, fetchHeroBadges, fetchMenuNavItems } from '@/lib/site-content';
import { HeroBanner } from '@/components/home/hero-banner';
import { BrandLogoMarquee } from '@/components/home/brand-logo-marquee';
import { BestSellingSection } from '@/components/home/best-selling-section';
import { SeasonalFragrancesSection } from '@/components/home/seasonal-fragrances-section';
import { TextSection } from '@/components/home/text-section';
import { OurServicesSection } from '@/components/home/our-services-section';
import { MenCollectionSection } from '@/components/home/men-collection-section';
import { PromotionBannerSection } from '@/components/home/promotion-banner-section';
import { WomenCollectionSection } from '@/components/home/women-collection-section';
import { TestimonialsSection } from '@/components/home/testimonials-section';
import { CollectionComingSoon } from '@/components/home/collection-coming-soon';
import { StorefrontFooter } from '@/components/layout/footer';
import { fetchMarqueeBrands } from '@/lib/storefront-brands';
import { fetchHomeCatalog, isHomeCatalogEmpty } from '@/lib/home-catalog';
import { fetchHeroSlides, fetchPromotionBanners } from '@/lib/hero-banners';
import { fetchHomeSections, type HomeSectionId } from '@/lib/home-layout';

const PRODUCT_SECTIONS: readonly HomeSectionId[] = ['best_selling', 'seasonal', 'men', 'women'];

export default async function StorefrontHomePage(): Promise<React.JSX.Element> {
  // Order, titles and visibility come from the admin `homepage` setting; hidden sections are not fetched.
  const sections = await fetchHomeSections();
  const ids = sections.map((s) => s.id);
  const shows = (id: HomeSectionId) => ids.includes(id);

  // Product sections show live catalog data only; a section with nothing to show is hidden.
  const [
    marqueeBrands,
    home,
    brandsMenu,
    liveSlides,
    heroBadges,
    promotions,
    menuItems,
    featuredReviews,
  ] = await Promise.all([
    shows('brand_marquee') ? fetchMarqueeBrands() : [],
    fetchHomeCatalog({}, ids),
    fetchBrandsMenu(),
    fetchHeroSlides(),
    fetchHeroBadges(),
    shows('promotion') ? fetchPromotionBanners() : [],
    fetchMenuNavItems(),
    shows('reviews') ? fetchFeaturedReviews() : [],
  ]);
  // An empty store shows "coming soon" where the first visible product section would be.
  const comingSoonAt = isHomeCatalogEmpty(home)
    ? ids.find((id) => PRODUCT_SECTIONS.includes(id))
    : undefined;

  function renderSection(id: HomeSectionId, title: string | null): React.ReactNode {
    if (id === comingSoonAt) return <CollectionComingSoon />;
    const t = title ? { title } : {};
    switch (id) {
      case 'brand_marquee':
        return marqueeBrands.length > 0 ? <BrandLogoMarquee brands={marqueeBrands} /> : null;
      case 'best_selling':
        return home.bestSelling.length > 0 ? (
          <BestSellingSection products={home.bestSelling} {...t} />
        ) : null;
      case 'seasonal':
        return home.winter.length > 0 ? (
          <SeasonalFragrancesSection products={home.winter} {...t} />
        ) : null;
      case 'text':
        return <TextSection />;
      case 'services':
        return <OurServicesSection pillars={heroBadges} />;
      case 'men':
        return home.men.length > 0 ? <MenCollectionSection products={home.men} {...t} /> : null;
      case 'promotion':
        // Same rule as the hero: null keeps the built-in banner, [] hides it, else first live.
        if (promotions === null) return <PromotionBannerSection />;
        return promotions[0] ? <PromotionBannerSection {...promotions[0]} /> : null;
      case 'women':
        return home.women.length > 0 ? (
          <WomenCollectionSection products={home.women} {...t} />
        ) : null;
      case 'reviews':
        return featuredReviews.length > 0 ? (
          <TestimonialsSection reviews={featuredReviews} {...t} />
        ) : null;
    }
  }

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader />
      <MenuNavBar items={menuItems} activeId="home" brandsMenu={brandsMenu} />
      <main className="w-full flex-1">
        {/* null = API unreachable: HeroBanner keeps its built-in slides. [] = none live: hidden. */}
        {liveSlides === null ? (
          <HeroBanner />
        ) : liveSlides.length > 0 ? (
          <HeroBanner slides={liveSlides} />
        ) : null}
        {sections.map((s) => (
          <React.Fragment key={s.id}>{renderSection(s.id, s.title)}</React.Fragment>
        ))}
      </main>
      <StorefrontFooter />
    </div>
  );
}
