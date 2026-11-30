import type * as React from 'react';
import type { Metadata } from 'next';
import { BulkConverter } from '@/components/media/converter/bulk-converter';

export const metadata: Metadata = {
  title: 'Image Converter',
  description: 'Convert and compress images to WebP in bulk before saving them to the library.',
  robots: { index: false, follow: false },
};

export default function ImageConverterPage(): React.JSX.Element {
  return <BulkConverter />;
}
