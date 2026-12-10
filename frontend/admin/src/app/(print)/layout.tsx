import type * as React from 'react';
import { Instrument_Serif } from 'next/font/google';
import '@ruvlora/shared/invoice.css';

/** Serif used only by printed documents (same display face as the storefront). */
const invoiceSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-invoice-serif',
  display: 'swap',
});

/** Print pages: no sidebar or admin chrome, just the document and a small toolbar. */
export default function PrintLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return <div className={invoiceSerif.variable}>{children}</div>;
}
