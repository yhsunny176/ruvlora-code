import { invoiceFileName, type InvoiceLayout } from './invoice-batch';

/** Marks each printed invoice/receipt so "Save as JPG" can find it with its order number. */
export const INVOICE_IMAGE_ATTRIBUTE = 'data-invoice-order';

/** `Ruvlora-Invoice-RL-….jpg` / `Ruvlora-Receipt-RL-….jpg` for one invoice. */
export function invoiceImageFileName(orderNumber: string, layout: InvoiceLayout): string {
  return `${invoiceFileName([orderNumber], layout)}.jpg`;
}

const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 250));

/**
 * Renders each invoice on the page to a JPG (2× for sharp text) and downloads it.
 * `html-to-image` is loaded only when needed. Returns how many files were saved.
 */
export async function saveInvoicesAsJpeg(layout: InvoiceLayout): Promise<number> {
  const { toJpeg } = await import('html-to-image');
  const elements = [...document.querySelectorAll<HTMLElement>(`[${INVOICE_IMAGE_ATTRIBUTE}]`)];
  // Make sure the logo and fonts are ready before drawing.
  await document.fonts.ready;

  let saved = 0;
  for (const element of elements) {
    const orderNumber = element.getAttribute(INVOICE_IMAGE_ATTRIBUTE) ?? 'invoice';
    const dataUrl = await toJpeg(element, {
      quality: 0.95,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      // The on-screen sheet has a shadow and centring margin; the image should not.
      style: { boxShadow: 'none', margin: '0' },
    });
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
  return saved;
}
