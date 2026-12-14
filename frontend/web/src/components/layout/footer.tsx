import * as React from 'react';
import Link from 'next/link';
import { Facebook, Instagram, Tiktok, Whatsapp } from '@deemlol/next-icons';
import { DEFAULT_FOOTER_SETTINGS, type FooterSettings } from '@ruvlora/shared';
import { FooterReveal } from '@/components/layout/footer-reveal';
import { fetchSiteContent } from '@/lib/site-content';

type SocialNetwork = FooterSettings['socialLinks'][number]['network'];

// Not imported from account-menu: that is a client module, and its plain exports aren't values here.
const MY_ORDERS_PATH = '/account/orders';

const SOCIAL: Record<SocialNetwork, { label: string; Icon: typeof Facebook }> = {
  facebook: { label: 'Facebook', Icon: Facebook },
  instagram: { label: 'Instagram', Icon: Instagram },
  whatsapp: { label: 'WhatsApp', Icon: Whatsapp },
  tiktok: { label: 'TikTok', Icon: Tiktok },
};

export interface StorefrontFooterProps {
  className?: string;
}

const FOOTER_LINK_CLASS =
  'inline-flex min-h-[44px] items-center font-sans text-[14px] leading-[1.4] font-normal text-on-dark-muted transition-colors duration-[250ms] ease-editorial hover:text-accent-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-gold motion-reduce:transition-none md:min-h-0';

/**
 * Storefront Footer Section (Section 8 — ruvlora-design/footer.jpg reference).
 * Content comes from the admin's Footer & Contact settings; the built-in footer is used when
 * none is saved or the API is unreachable.
 */
export async function StorefrontFooter({
  className,
}: StorefrontFooterProps): Promise<React.JSX.Element> {
  const footer = (await fetchSiteContent())?.footer ?? DEFAULT_FOOTER_SETTINGS;
  // My Orders is always reachable, even if a footer saved in admin leaves it out.
  const usefulLinks = footer.usefulLinks.some((item) => item.href === MY_ORDERS_PATH)
    ? footer.usefulLinks
    : [...footer.usefulLinks, { label: 'My Orders', href: MY_ORDERS_PATH }];
  const currentYear = new Date().getFullYear();

  return (
    <FooterReveal className={className}>
      <div className="mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-12 px-3 pt-14 pb-12 sm:px-6 md:px-8 lg:flex-row lg:items-start lg:gap-12 lg:px-12 xl:px-20 xl:pt-[64px] xl:pb-[48px]">
        {/* Left: Gold Emblem/Wordmark & Authentic Fragrances Tagline */}
        <div data-footer-column="true" className="min-w-0">
          <Link
            href="/"
            aria-label="Ruvlora home"
            className="focus-visible:outline-accent-gold inline-block rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <span
              role="img"
              aria-label="Ruvlora"
              className="bg-accent-gold block h-[41px] w-[192px]"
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

          {footer.tagline ? (
            <p className="text-on-dark mt-[30px] max-w-[404px] font-sans text-[15px] leading-[1.6] font-normal">
              {footer.tagline}
            </p>
          ) : null}
        </div>

        {/* Right: Information, Useful Links & Get In Touch Columns */}
        <div className="grid w-full grid-cols-1 gap-10 sm:grid-cols-3 lg:w-[580px] lg:shrink-0 xl:w-[628px] xl:grid-cols-[218px_217px_193px] xl:gap-0 xl:pt-[6px]">
          <nav aria-label="Information" data-footer-column="true">
            <h2 className="text-on-dark font-sans text-[16px] leading-[1.3] font-medium">
              Information
            </h2>
            <ul className="mt-3 space-y-0 md:mt-6 md:space-y-[18px]">
              {footer.informationLinks.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  <Link href={item.href} className={FOOTER_LINK_CLASS}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Useful Links" data-footer-column="true">
            <h2 className="text-on-dark font-sans text-[16px] leading-[1.3] font-medium">
              Useful Links
            </h2>
            <ul className="mt-3 space-y-0 md:mt-6 md:space-y-[18px]">
              {usefulLinks.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  <Link href={item.href} className={FOOTER_LINK_CLASS}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div data-footer-column="true">
            <h2 className="text-on-dark font-sans text-[16px] leading-[1.3] font-medium">
              Get In Touch
            </h2>
            <address className="text-on-dark-muted mt-3 space-y-2 font-sans text-[14px] leading-[1.4] font-normal not-italic md:mt-6 md:space-y-[18px]">
              {footer.phone ? (
                <p>
                  <a
                    href={`tel:${footer.phone.replace(/[^\d+]/g, '')}`}
                    className={FOOTER_LINK_CLASS}
                  >
                    {footer.phone}
                  </a>
                </p>
              ) : null}
              {footer.addressLines.map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </address>
          </div>
        </div>
      </div>

      {/* Full-Width Bottom Hairline Divider */}
      <div className="border-footer-border w-full border-t">
        <div
          data-footer-bottom="true"
          className="mx-auto flex w-full max-w-[1440px] flex-col items-start justify-between gap-4 px-3 py-7 sm:flex-row sm:items-center sm:px-6 md:px-8 lg:px-12 xl:px-20 xl:py-[32px]"
        >
          <p className="text-on-dark font-sans text-[14px] leading-[1.4] font-medium">
            © {currentYear} Ruvlora. All Rights Reserved.
          </p>

          {footer.socialLinks.length > 0 ? (
            <div className="flex flex-wrap items-center gap-6 sm:gap-7">
              <span className="text-on-dark font-sans text-[16px] leading-none font-medium">
                Follow Us:
              </span>
              <ul className="flex flex-wrap items-center gap-x-6 sm:gap-x-7">
                {footer.socialLinks.map(({ network, url }) => {
                  const { label, Icon } = SOCIAL[network];
                  return (
                    <li key={network}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-on-dark ease-editorial hover:text-accent-gold focus-visible:outline-accent-gold inline-flex min-h-[44px] items-center gap-2.5 font-sans text-[15px] leading-none font-normal transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none md:min-h-0"
                      >
                        <Icon size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                        <span>{label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </FooterReveal>
  );
}
