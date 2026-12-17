import type { Metadata } from 'next';
import { Instrument_Serif, Manrope, Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { CartDrawer } from '@/components/cart/cart-drawer';
import { ScrollToTopButton } from '@/components/layout/scroll-to-top-button';
import { MetaPixelProvider } from '@/components/meta/meta-pixel-provider';
import { PopupLoader } from '@/components/popup/popup-loader';
import { AuthProvider } from '@/components/providers/auth-provider';
import { SmoothScrollProvider } from '@/components/providers/smooth-scroll-provider';
import { Toaster } from '@/components/providers/toaster';
import { WishlistSessionSync } from '@/lib/use-wishlist';
import { googleTagScripts, rootMetadata } from '@/lib/seo-settings';
import { fetchSiteContent } from '@/lib/site-content';
import './globals.css';

const storefrontSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-storefront-sans',
  display: 'swap',
});

const storefrontSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-storefront-serif',
  display: 'swap',
});

const profileManrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-profile-manrope',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  return rootMetadata((await fetchSiteContent())?.seo);
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): Promise<React.JSX.Element> {
  const siteContent = await fetchSiteContent();
  const tagScripts = googleTagScripts(siteContent?.seo);
  const popups = siteContent?.popups?.items.filter((p) => p.isActive) ?? [];
  return (
    <html
      lang="en"
      className={`${storefrontSans.variable} ${storefrontSerif.variable} ${profileManrope.variable}`}
    >
      <body className="bg-surface text-primary flex min-h-screen flex-col font-sans antialiased">
        {/* Without JavaScript images never report "loaded": don't leave them under a skeleton. */}
        <noscript>
          <style>{'[data-img-skeleton]{display:none}'}</style>
        </noscript>
        <AuthProvider>
          <SmoothScrollProvider>
            <NuqsAdapter>{children}</NuqsAdapter>
            <CartDrawer />
            <ScrollToTopButton />
            {popups.length > 0 ? <PopupLoader popups={popups} /> : null}
          </SmoothScrollProvider>
          <Toaster />
          <WishlistSessionSync />
          <MetaPixelProvider />
        </AuthProvider>
        {tagScripts.map((tag) =>
          tag.src ? (
            <Script key={tag.id} id={tag.id} src={tag.src} strategy="afterInteractive" />
          ) : (
            <Script key={tag.id} id={tag.id} strategy="afterInteractive">
              {tag.code}
            </Script>
          ),
        )}
      </body>
    </html>
  );
}
