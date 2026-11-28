import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import { Toaster } from '@/components/ui/toaster';
import { AdminQueryProvider } from '@/lib/query-client';
import './globals.css';

const adminSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-admin-sans',
  display: 'swap',
});

const adminMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-admin-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Ruvlora Operations Desk',
    template: '%s — Ruvlora Admin',
  },
  description: 'Ruvlora Fragrance Operations & Cash-on-Delivery Verification Desk (Bangladesh)',
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html lang="en" className={`${adminSans.variable} ${adminMono.variable}`}>
      <body className="bg-canvas text-espresso min-h-screen font-sans antialiased">
        <AdminQueryProvider>{children}</AdminQueryProvider>
        <Toaster />
      </body>
    </html>
  );
}
