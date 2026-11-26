'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { Facebook, Instagram } from '@deemlol/next-icons';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export interface FooterNavLink {
  readonly label: string;
  readonly href: string;
}

export interface FooterSocialLink {
  readonly id: 'facebook' | 'instagram';
  readonly label: string;
  readonly href: string;
}

export const FOOTER_TAGLINE =
  'Your Scent, Sourced From The World’s Best. Arabian, Designer & Niche Fragrances, 100% Authentic, Brought In From Authentic Sources To Your Doorstep In Bangladesh.';

export const FOOTER_INFORMATION_LINKS: readonly FooterNavLink[] = [
  { label: 'Refund & Returns', href: '/refund-returns' },
  { label: 'Shipping Details', href: '/shipping-details' },
  { label: 'Cancellation Policy', href: '/cancellation-policy' },
  { label: 'Privacy Policy', href: '/privacy-policy' },
  { label: 'Terms & Conditions', href: '/terms-and-conditions' },
] as const;

export const FOOTER_USEFUL_LINKS: readonly FooterNavLink[] = [
  { label: 'All Perfumes', href: '/shop' },
  { label: 'Brands', href: '/shop?view=brands' },
  { label: 'Men', href: '/shop?gender=male' },
  { label: 'Women', href: '/shop?gender=female' },
  { label: 'Sale', href: '/shop?sale=true' },
] as const;

export const FOOTER_CONTACT_INFO = {
  phoneDisplay: '+8801751832763',
  phoneHref: 'tel:+8801751832763',
  addressLine1: 'Bashundhara R/A, 1219',
  addressLine2: 'Dhaka, Bangladesh',
} as const;

export const FOOTER_SOCIAL_LINKS: readonly FooterSocialLink[] = [
  { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/ruvlora' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/ruvlora' },
] as const;

export interface StorefrontFooterProps {
  className?: string;
}

const FOOTER_LINK_CLASS =
  'inline-flex min-h-[44px] items-center font-sans text-[14px] leading-[1.4] font-normal text-[var(--color-ink-on-dark-muted)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent-gold)] motion-reduce:transition-none md:min-h-0';

function SocialIcon({ id }: { id: FooterSocialLink['id'] }): React.JSX.Element {
  if (id === 'facebook') {
    return <Facebook size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />;
  }
  return <Instagram size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />;
}

/**
 * Storefront Footer Section (Section 8 — ruvlora-design/footer.jpg reference).
 * Dark espresso-obsidian footer with gold Ruvlora emblem/wordmark, 3 navigation/contact
 * columns, full-width bottom hairline divider, and restrained GSAP ScrollTrigger reveal.
 */
export function StorefrontFooter({ className }: StorefrontFooterProps): React.JSX.Element {
  const currentYear = new Date().getFullYear();
  const footerRef = React.useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!footerRef.current) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-footer-column="true"]', {
          y: MOTION_CONFIG.revealYOffset,
          opacity: 0,
          duration: MOTION_CONFIG.revealDuration,
          stagger: MOTION_CONFIG.revealStagger,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 90%',
            once: true,
          },
        });

        gsap.from('[data-footer-bottom="true"]', {
          y: 10,
          opacity: 0,
          duration: 0.5,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '[data-footer-bottom="true"]',
            start: 'top 96%',
            once: true,
          },
        });
      });

      return () => mm.revert();
    },
    { scope: footerRef },
  );

  return (
    <footer
      ref={footerRef}
      aria-label="Storefront footer"
      data-storefront-footer="true"
      className={cn(
        'w-full bg-[var(--color-surface-footer)] text-[var(--color-ink-on-dark)]',
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-12 px-3 pt-14 pb-12 sm:px-6 md:px-8 lg:flex-row lg:items-start lg:gap-12 lg:px-12 xl:px-20 xl:pt-[64px] xl:pb-[48px]">
        {/* Left: Gold Emblem/Wordmark & Authentic Fragrances Tagline */}
        <div data-footer-column="true" className="min-w-0">
          <Link
            href="/"
            aria-label="Ruvlora home"
            className="inline-block rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-accent-gold)]"
          >
            <span
              role="img"
              aria-label="Ruvlora"
              className="block h-[41px] w-[192px] bg-[var(--color-accent-gold)]"
              style={{
                maskImage: 'url(/logo/ruvlora-logo-primary.svg)',
                WebkitMaskImage: 'url(/logo/ruvlora-logo-primary.svg)',
                maskRepeat: 'no-repeat',
                WebkitMaskRepeat: 'no-repeat',
                maskPosition: 'left center',
                WebkitMaskPosition: 'left center',
                maskSize: 'contain',
                WebkitMaskSize: 'contain',
              }}
            />
          </Link>

          <p className="mt-[30px] max-w-[404px] font-sans text-[15px] leading-[1.6] font-normal text-[var(--color-ink-on-dark)]">
            {FOOTER_TAGLINE}
          </p>
        </div>

        {/* Right: Information, Useful Links & Get In Touch Columns */}
        <div className="grid w-full grid-cols-1 gap-10 sm:grid-cols-3 lg:w-[580px] lg:shrink-0 xl:w-[628px] xl:grid-cols-[218px_217px_193px] xl:gap-0 xl:pt-[6px]">
          <nav aria-label="Information" data-footer-column="true">
            <h2 className="font-sans text-[16px] leading-[1.3] font-medium text-[var(--color-ink-on-dark)]">
              Information
            </h2>
            <ul className="mt-3 space-y-0 md:mt-6 md:space-y-[18px]">
              {FOOTER_INFORMATION_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={FOOTER_LINK_CLASS}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Useful Links" data-footer-column="true">
            <h2 className="font-sans text-[16px] leading-[1.3] font-medium text-[var(--color-ink-on-dark)]">
              Useful Links
            </h2>
            <ul className="mt-3 space-y-0 md:mt-6 md:space-y-[18px]">
              {FOOTER_USEFUL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={FOOTER_LINK_CLASS}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div data-footer-column="true">
            <h2 className="font-sans text-[16px] leading-[1.3] font-medium text-[var(--color-ink-on-dark)]">
              Get In Touch
            </h2>
            <address className="mt-3 space-y-2 font-sans text-[14px] leading-[1.4] font-normal text-[var(--color-ink-on-dark-muted)] not-italic md:mt-6 md:space-y-[18px]">
              <p>
                <a href={FOOTER_CONTACT_INFO.phoneHref} className={FOOTER_LINK_CLASS}>
                  {FOOTER_CONTACT_INFO.phoneDisplay}
                </a>
              </p>
              <p>{FOOTER_CONTACT_INFO.addressLine1}</p>
              <p>{FOOTER_CONTACT_INFO.addressLine2}</p>
            </address>
          </div>
        </div>
      </div>

      {/* Full-Width Bottom Hairline Divider */}
      <div className="w-full border-t border-[var(--color-border-footer)]">
        <div
          data-footer-bottom="true"
          className="mx-auto flex w-full max-w-[1440px] flex-col items-start justify-between gap-4 px-3 py-7 sm:flex-row sm:items-center sm:px-6 md:px-8 lg:px-12 xl:px-20 xl:py-[32px]"
        >
          <p className="font-sans text-[14px] leading-[1.4] font-medium text-[var(--color-ink-on-dark)]">
            © {currentYear} Ruvlora. All Rights Reserved.
          </p>

          <div className="flex flex-wrap items-center gap-6 sm:gap-7">
            <span className="font-sans text-[16px] leading-none font-medium text-[var(--color-ink-on-dark)]">
              Follow Us:
            </span>
            <ul className="flex items-center gap-6 sm:gap-7">
              {FOOTER_SOCIAL_LINKS.map((social) => (
                <li key={social.id}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2.5 font-sans text-[15px] leading-none font-normal text-[var(--color-ink-on-dark)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent-gold)] motion-reduce:transition-none md:min-h-0"
                  >
                    <SocialIcon id={social.id} />
                    <span>{social.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
