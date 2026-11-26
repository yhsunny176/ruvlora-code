import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  BRANDS_MEGA_MENU_ID,
  MENU_NAV_ITEMS,
  MOBILE_NAV_DRAWER_ID,
  MenuNavBar,
  resolveActiveNavId,
} from '@/components/layout/menu-nav-bar';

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
      'bg-[var(--color-accent-gold)] opacity-0 will-change-[transform,opacity]',
    );
    expect(html).toContain('origin-left');
    expect(html).not.toContain('bg-[var(--color-accent-gold)] opacity-100');
  });

  it('switches aria-current="page" when activeId is provided without adding a resting gold bar', () => {
    const html = renderToStaticMarkup(<MenuNavBar activeId="brands" />);

    const currentMatches = html.match(/aria-current="page"/g) ?? [];
    expect(currentMatches).toHaveLength(1);
    expect(html).toMatch(
      /<a[^>]*aria-current="page"[^>]*href="\/shop\?view=brands"[^>]*><span>BRANDS<\/span>/,
    );
    expect(html).not.toMatch(/<a[^>]*aria-current="page"[^>]*href="\/"[^>]*>/);
    expect(html).not.toContain('bg-[var(--color-accent-gold)] opacity-100');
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
    expect(html).toContain('hidden w-full md:grid md:h-[76px] md:grid-cols-7');
    expect(html).toContain('lg:px-12 xl:px-20');
    expect(html).toContain('text-[12px] leading-none');
    expect(html).toContain('lg:px-2 lg:text-[14px] xl:text-[16px]');
    expect(html).toContain('focus-visible:ring-inset');
    expect(html).not.toContain('text-[var(--color-ink-secondary)] uppercase');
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
    const html = renderToStaticMarkup(<MenuNavBar defaultBrandsMenuOpen />);

    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain(`id="${BRANDS_MEGA_MENU_ID}"`);
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Brands directory"');
    expect(html).toContain('data-brands-mega-menu="true"');
    expect(html).toContain('data-lenis-prevent');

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
});
