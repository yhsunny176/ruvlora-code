import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { SmoothScrollProvider } from '@/components/providers/smooth-scroll-provider';
import './globals.css';

const storefrontSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-storefront-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Ruvlora — Multi-Brand Fine Fragrances in Bangladesh',
    template: '%s — Ruvlora',
  },
  description:
    'Discover authentic designer, niche, and artisanal perfumes in Bangladesh. Cash on Delivery (BDT) across Inside Dhaka, Sub-Dhaka, and Outside Dhaka.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html lang="en" className={storefrontSans.variable}>
      <body className="flex min-h-screen flex-col bg-[var(--color-surface-background)] font-sans text-[var(--color-ink-primary)] antialiased">
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
      </body>
    </html>
  );
}
