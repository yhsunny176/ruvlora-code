import { INVOICE_IMAGE_ATTRIBUTE } from '@ruvlora/shared';
import { invoiceFileName, type InvoiceLayout } from './invoice-batch';

export { INVOICE_IMAGE_ATTRIBUTE } from '@ruvlora/shared';

/** `Ruvlora-Invoice-RL-….jpg` / `Ruvlora-Receipt-RL-….jpg` for one invoice. */
export function invoiceImageFileName(orderNumber: string, layout: InvoiceLayout): string {
  return `${invoiceFileName([orderNumber], layout)}.jpg`;
}

const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 250));

/** 1×1 transparent GIF drawn in place of a photo that still cannot be loaded. */
const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const SAVE_TIMEOUT_MS = 30_000;

/**
 * The drawing library re-downloads every image with `fetch`, which the media bucket blocks
 * (no CORS headers). Other-site images go through Next's same-site image endpoint instead.
 * Returns null when the image can stay as it is.
 */
export function exportSafeImageUrl(src: string, origin: string): string | null {
  if (!/^https?:\/\//.test(src)) return null;
  if (new URL(src).origin === origin) return null;
  return `/_next/image?url=${encodeURIComponent(src)}&w=256&q=75`;
}

/** Points the invoices' photos at same-site copies; resolves once they loaded, returns an undo. */
async function swapToSameSiteImages(elements: HTMLElement[]): Promise<() => void> {
  const swapped: Array<[HTMLImageElement, string]> = [];
  for (const element of elements) {
    for (const img of element.querySelectorAll('img')) {
      const safe = exportSafeImageUrl(img.currentSrc || img.src, window.location.origin);
      if (!safe) continue;
      swapped.push([img, img.getAttribute('src') ?? '']);
      img.src = safe;
    }
  }
  await Promise.all(swapped.map(([img]) => img.decode().catch(() => undefined)));
  return () => {
    for (const [img, src] of swapped) img.src = src;
  };
}

function withTimeout<T>(work: Promise<T>): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(new Error('it took too long. Check the connection and try again.')),
        SAVE_TIMEOUT_MS,
      ),
    ),
  ]);
}

/**
 * Renders each invoice on the page to a JPG (2× for sharp text) and downloads it.
 * `html-to-image` is loaded only when needed. Returns how many files were saved.
 */
export async function saveInvoicesAsJpeg(layout: InvoiceLayout): Promise<number> {
  const { toJpeg } = await import('html-to-image');
  const elements = [...document.querySelectorAll<HTMLElement>(`[${INVOICE_IMAGE_ATTRIBUTE}]`)];
  // Make sure the logo and fonts are ready before drawing.
  await document.fonts.ready;

  const restore = await swapToSameSiteImages(elements);
  let saved = 0;
  try {
    for (const element of elements) {
      const orderNumber = element.getAttribute(INVOICE_IMAGE_ATTRIBUTE) ?? 'invoice';
      const dataUrl = await withTimeout(
        toJpeg(element, {
          quality: 0.95,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          // The on-screen sheet has a shadow and centring margin; the image should not.
          style: { boxShadow: 'none', margin: '0' },
          // A photo that still fails becomes blank instead of stopping the whole save.
          imagePlaceholder: EMPTY_IMAGE,
        }),
      );
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = invoiceImageFileName(orderNumber, layout);
      document.body.appendChild(link);
      link.click();
      link.remove();
      saved += 1;
      // Give the browser a moment between downloads (it may ask once to allow several).
      if (saved < elements.length) await nextFrame();
    }
  } finally {
    restore();
  }
  return saved;
}
