import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  BRANDS_MEGA_MENU_ID,
  MENU_NAV_ITEMS,
  MOBILE_BRANDS_SUBMENU_ID,
  MOBILE_NAV_DRAWER_ID,
  MenuNavBar,
  resolveActiveNavId,
} from '@/components/layout/menu-nav-bar';
import type { BrandsMenuData } from '@/lib/brands-menu';

const BRANDS_MENU: BrandsMenuData = {
  featured: ['Armaf', 'French Avenue', 'Lattafa', 'Rasasi', 'Rayhaan'].map((name) => {
    const slug = name.toLowerCase().replace(' ', '-');
    return { id: slug, name, slug, href: `/shop?brand=${slug}` };
  }),
  brandOfTheMonth: {
    name: 'French Avenue',
    slug: 'french-avenue',
    href: '/shop?brand=french-avenue',
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue — Brand of the Month',
    ctaLabel: 'Explore Now',
  },
};

describe('MenuNavBar (navbar.jpg reference)', () => {
  it('renders an accessible Primary navigation landmark with all 7 items in exact order', () => {
    const html = renderToStaticMarkup(<MenuNavBar />);

    expect(html).toContain('<nav aria-label="Primary"');

    const expectedLabels = [
      'HOME',
      'ALL PERFUMES',
      'NEW ARRIVALS',
      'BRANDS',
      'MEN',
      'WOMEN',
      'SALE',
    ];
    let lastIndex = -1;
    for (const label of expectedLabels) {
      const idx = html.indexOf(`<span>${label}</span>`);
      expect(idx).toBeGreaterThan(lastIndex);
      lastIndex = idx;
    }

    expect(html).toContain('href="/"');
    expect(html).toContain('href="/shop"');
    expect(html).toContain('href="/shop?sort=newest"');
    expect(html).toContain('href="/shop?view=brands"');
    expect(html).toContain('href="/shop?gender=male"');
    expect(html).toContain('href="/shop?gender=female"');
    expect(html).toContain('href="/shop?sale=true"');
  });

  it('marks HOME active by default with aria-current="page" and renders a single shared hover-only gold indicator', () => {
    const html = renderToStaticMarkup(<MenuNavBar />);

    const currentMatches = html.match(/aria-current="page"/g) ?? [];
    expect(currentMatches).toHaveLength(1);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/"[^>]*><span>HOME<\/span>/);

    const navItemMatches = html.match(/data-nav-item="true"/g) ?? [];
    expect(navItemMatches).toHaveLength(7);

    const indicatorMatches = html.match(/data-nav-indicator="true"/g) ?? [];
    expect(indicatorMatches).toHaveLength(1);
    expect(html).toContain(
      'bg-accent-gold block h-full w-full origin-left opacity-0 will-change-[transform,opacity]',
    );
    expect(html).toContain('origin-left');
    expect(html).not.toContain('bg-accent-gold opacity-100');
  });

  it('switches aria-current="page" when activeId is provided without adding a resting gold bar', () => {
    const html = renderToStaticMarkup(<MenuNavBar activeId="brands" />);

    const currentMatches = html.match(/aria-current="page"/g) ?? [];
    expect(currentMatches).toHaveLength(1);
    expect(html).toMatch(
      /<a[^>]*aria-current="page"[^>]*href="\/shop\?view=brands"[^>]*><span>BRANDS<\/span>/,
    );
    expect(html).not.toMatch(/<a[^>]*aria-current="page"[^>]*href="\/"[^>]*>/);
    expect(html).not.toContain('bg-accent-gold opacity-100');
  });

  it('resolves active navigation IDs accurately across paths and overrides', () => {
    expect(resolveActiveNavId('/', MENU_NAV_ITEMS)).toBe('home');
    expect(resolveActiveNavId(null, MENU_NAV_ITEMS)).toBe('home');
    expect(resolveActiveNavId('/shop', MENU_NAV_ITEMS)).toBe('all-perfumes');
    expect(resolveActiveNavId('/shop', MENU_NAV_ITEMS, 'sale')).toBe('sale');
    expect(resolveActiveNavId('/shop', MENU_NAV_ITEMS, '')).toBeNull();
    expect(resolveActiveNavId('/checkout', MENU_NAV_ITEMS)).toBeNull();
  });

  it('renders a mobile hamburger trigger below md and a 7-column desktop grid on md+', () => {
    const html = renderToStaticMarkup(<MenuNavBar />);

    expect(html).toContain('aria-label="Open navigation menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(`aria-controls="${MOBILE_NAV_DRAWER_ID}"`);
    expect(html).toContain('md:hidden');
    expect(html).toContain('hidden w-full md:grid md:h-[76px]');
    expect(html).toContain('grid-template-columns:repeat(7, minmax(0, 1fr))');
    expect(html).toContain('lg:px-12 xl:px-20');
    expect(html).toContain('text-[12px] leading-none');
    expect(html).toContain('lg:px-2 lg:text-[14px] xl:text-[16px]');
    expect(html).toContain('focus-visible:ring-inset');
    expect(html).not.toContain('text-secondary uppercase');
    expect(html).not.toContain(`id="${MOBILE_NAV_DRAWER_ID}"`);
  });

  it('renders the accessible slide-over mobile drawer with Lenis prevent and 7 nav links when open', () => {
    const html = renderToStaticMarkup(<MenuNavBar defaultMobileMenuOpen activeId="men" />);

    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain(`id="${MOBILE_NAV_DRAWER_ID}"`);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('data-lenis-prevent');
    expect(html).toContain('aria-label="Close navigation menu"');

    const mobileItemMatches = html.match(/data-mobile-nav-item="true"/g) ?? [];
    expect(mobileItemMatches).toHaveLength(7);
    expect(html).toContain('min-h-[52px]');

    // Only the item with a mega-menu (BRANDS) renders a right chevron icon in mobile drawer
    const mobileChevronMatches = html.match(/data-mobile-nav-chevron="true"/g) ?? [];
    expect(mobileChevronMatches).toHaveLength(1);
    expect(html).toContain(`aria-controls="${MOBILE_BRANDS_SUBMENU_ID}"`);
    expect(html).not.toContain(`id="${MOBILE_BRANDS_SUBMENU_ID}"`);
  });

  it('renders the accessible expandable Brands accordion inside MobileNavDrawer when opened', () => {
    const html = renderToStaticMarkup(
      <MenuNavBar
        defaultMobileMenuOpen
        defaultMobileBrandsOpen
        activeId="brands"
        brandsMenu={BRANDS_MENU}
      />,
    );

    expect(html).toContain(`id="${MOBILE_BRANDS_SUBMENU_ID}"`);
    expect(html).toContain('data-mobile-brands-submenu="true"');
    expect(html).toContain('data-lenis-prevent');
    expect(html).toContain('min-h-[44px]');

    const mobileSubmenuStart = html.indexOf(`id="${MOBILE_BRANDS_SUBMENU_ID}"`);
    expect(mobileSubmenuStart).toBeGreaterThan(-1);
    const mobileSubmenuSlice = html.slice(mobileSubmenuStart);
    expect(mobileSubmenuSlice).toContain('flex flex-col gap-6');
    expect(mobileSubmenuSlice).toMatch(
      /<a[^>]*class="[^"]*font-bold[^"]*"[^>]*href="\/shop\?view=brands"[^>]*>Brands A-Z<\/a>/,
    );
    expect(mobileSubmenuSlice).toMatch(/<p[^>]*class="[^"]*font-bold[^"]*"[^>]*>Featured<\/p>/);
    expect(mobileSubmenuSlice).toMatch(
      /<p[^>]*class="[^"]*font-bold[^"]*"[^>]*>Brand of the Month<\/p>/,
    );

    for (const featuredBrand of ['Armaf', 'French Avenue', 'Lattafa', 'Rasasi', 'Rayhaan']) {
      expect(html).toContain(featuredBrand);
    }
    expect(html).toContain('/products/product-luquid-brun-french-avenue.webp');
    expect(html).toContain('Explore Now');
  });

  it('keeps the Brands mega-menu closed by default with accessible disclosure attributes on BRANDS', () => {
    const html = renderToStaticMarkup(<MenuNavBar />);

    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(`aria-controls="${BRANDS_MEGA_MENU_ID}"`);
    expect(html).toContain('aria-haspopup="true"');
    expect(html).not.toContain(`id="${BRANDS_MEGA_MENU_ID}"`);
    expect(html).not.toContain('data-brands-mega-menu="true"');
  });

  it('renders the 3-column Brands mega-menu matching expanded-navbar.jpg when open', () => {
    const html = renderToStaticMarkup(
      <MenuNavBar defaultBrandsMenuOpen brandsMenu={BRANDS_MENU} />,
    );

    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain(`id="${BRANDS_MEGA_MENU_ID}"`);
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Brands directory"');
    expect(html).toContain('data-brands-mega-menu="true"');
    expect(html).toContain('data-lenis-prevent');
    expect(html).toContain('border-t-navbar-border border-b-hairline');
    expect(html).toContain('border-t border-b');
    expect(html).toContain('md:px-8 md:py-9 lg:px-12 lg:py-11 xl:px-20 xl:py-[48px]');
    expect(html).toContain('max-w-[200px]');
    expect(html).toContain('lg:max-w-[240px] xl:max-w-[268px]');

    const megaMenuStart = html.indexOf(`id="${BRANDS_MEGA_MENU_ID}"`);
    const featuredSectionStart = html.indexOf('id="brands-featured-heading"');
    const spotlightSectionStart = html.indexOf('id="brands-spotlight-heading"');
    expect(megaMenuStart).toBeGreaterThan(-1);
    expect(featuredSectionStart).toBeGreaterThan(megaMenuStart);
    expect(spotlightSectionStart).toBeGreaterThan(featuredSectionStart);

    const megaMenuSlice = html.slice(megaMenuStart);
    expect(megaMenuSlice).toMatch(/<a[^>]*href="\/shop\?view=brands"[^>]*>Brands A-Z<\/a>/);
    for (const omittedBrand of [
      'Afnan',
      'Ahmed Al Maghribi',
      'Al Haramain',
      'Khadlaj',
      'View All Brands',
    ]) {
      expect(megaMenuSlice).not.toContain(omittedBrand);
    }

    const featuredSlice = html.slice(featuredSectionStart, spotlightSectionStart);
    let lastFeaturedIndex = -1;
    for (const featuredBrand of ['Armaf', 'French Avenue', 'Lattafa', 'Rasasi', 'Rayhaan']) {
      const idx = featuredSlice.indexOf(featuredBrand);
      expect(idx).toBeGreaterThan(lastFeaturedIndex);
      lastFeaturedIndex = idx;
    }

    const spotlightSlice = html.slice(spotlightSectionStart);
    expect(spotlightSlice).toContain('Brand of the Month');
    expect(spotlightSlice).toContain('French Avenue');
    expect(spotlightSlice).toContain('/products/product-luquid-brun-french-avenue.webp');
    expect(spotlightSlice).toContain('Explore Now');
    expect(spotlightSlice).toContain('href="/shop?brand=french-avenue"');
  });

  it('shows only Brands A-Z, no invented brands, when there is no live brand data', () => {
    const desktop = renderToStaticMarkup(<MenuNavBar defaultBrandsMenuOpen />);
    const mobile = renderToStaticMarkup(
      <MenuNavBar defaultMobileMenuOpen defaultMobileBrandsOpen activeId="brands" />,
    );
    for (const html of [desktop, mobile]) {
      expect(html).toContain('Brands A-Z');
      expect(html).not.toContain('Featured</p>');
      expect(html).not.toContain('Brand of the Month');
      expect(html).not.toContain('Armaf');
      expect(html).not.toContain('/products/product-luquid-brun-french-avenue.webp');
    }
  });

  it('renders edited items in order, one column each, keeping the Brands mega-menu on its id', () => {
    const items = [
      { id: 'sale', label: 'Offers', href: '/shop?sale=true' },
      { id: 'brands', label: 'Our Brands', href: '/brands' },
    ];
    const html = renderToStaticMarkup(<MenuNavBar items={items} defaultMobileMenuOpen />);

    expect(html.indexOf('<span>Offers</span>')).toBeLessThan(
      html.indexOf('<span>Our Brands</span>'),
    );
    expect(html).toContain('grid-template-columns:repeat(2, minmax(0, 1fr))');
    expect(html).toContain(`aria-controls="${BRANDS_MEGA_MENU_ID}"`);
    expect(html).not.toContain('ALL PERFUMES');
    expect(resolveActiveNavId('/brands', items)).toBe('brands');
  });
});
