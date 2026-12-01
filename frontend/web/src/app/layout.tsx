import type { Metadata } from 'next';
import { Instrument_Serif, Manrope, Plus_Jakarta_Sans } from 'next/font/google';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { CartDrawer } from '@/components/cart/cart-drawer';
import { ScrollToTopButton } from '@/components/layout/scroll-to-top-button';
import { AuthProvider } from '@/components/providers/auth-provider';
import { SmoothScrollProvider } from '@/components/providers/smooth-scroll-provider';
import { Toaster } from '@/components/providers/toaster';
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

export const metadata: Metadata = {
  title: {
    default: 'Ruvlora — Authentic Perfumes at Affordable Prices',
    template: '%s — Ruvlora',
  },
  description:
    'Discover authentic designer, niche, and artisanal perfumes in Bangladesh. Cash on Delivery (BDT) across all 64 districts.',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
    shortcut: ['/favicon.svg'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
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
          </SmoothScrollProvider>
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
