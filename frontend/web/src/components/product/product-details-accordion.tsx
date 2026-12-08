import * as React from 'react';
import { Plus } from 'lucide-react';
import type { CatalogProductDetail } from '@/lib/catalog-mappers';
import type { ProductDetail } from '@/lib/product-details';
import { cn } from '@/lib/utils';

export interface ProductDetailsAccordionProps {
  product: ProductDetail;
  /** Active product FAQs from the API, shown before the store-wide FAQs. */
  faqs?: CatalogProductDetail['faqs'];
  className?: string;
}

/**
 * Pure React Server Component rendering clean `Features`, `Description`, and `FAQ`
 * native `<details>` accordions matching `ruvlora-design/product-details.jpg`
 * with zero client JS hydration.
 */
export function ProductDetailsAccordion({
  product,
  faqs = [],
  className,
}: ProductDetailsAccordionProps): React.JSX.Element {
  return (
    <div data-pdp-accordion="true" className={cn('border-hairline border-b', className)}>
      {/* 1. Features (open by default, matching reference) */}
      <details open className="group border-hairline border-t">
        <summary className="text-brand focus-visible:outline-focus flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-sans text-[16px] font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden">
          <span>Features</span>
          <Plus
            aria-hidden="true"
            className="text-brand ease-editorial h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
          />
        </summary>
        <ul className="text-primary list-disc space-y-2.5 pb-6 pl-5 font-sans text-[13.5px]">
          <li>Brand: {product.brand}</li>
          <li>Concentration: {product.concentrationLabel}</li>
          <li>Gender: {product.genderLabel}</li>
          {product.categoryLabel ? <li>Category: {product.categoryLabel}</li> : null}
          {product.performance.longevityLabel || product.performance.bestSeason ? (
            <li>
              Longevity &amp; Season:{' '}
              {[product.performance.longevityLabel, product.performance.bestSeason]
                .filter(Boolean)
                .join(' · ')}
            </li>
          ) : null}
          <li>Authenticity: 100% Genuine Sealed Bottle &amp; Verifiable Batch</li>
        </ul>
      </details>

      {/* 2. Description (collapsed by default for clean progressive disclosure) */}
      {product.summaryTagline || product.storyParagraphs.length > 0 ? (
        <details className="group border-hairline border-t">
          <summary className="text-brand focus-visible:outline-focus flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-sans text-[16px] font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden">
            <span>Description</span>
            <Plus
              aria-hidden="true"
              className="text-brand ease-editorial h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
            />
          </summary>
          <div className="text-secondary space-y-3 pb-6 font-sans text-[14px] leading-[1.65]">
            {product.summaryTagline ? (
              <p className="text-primary font-medium">{product.summaryTagline}</p>
            ) : null}
            {product.storyParagraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </details>
      ) : null}

      {/* 3. FAQ */}
      <details className="group border-hairline border-t">
        <summary className="text-brand focus-visible:outline-focus flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-sans text-[16px] font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden">
          <span>FAQ</span>
          <Plus
            aria-hidden="true"
            className="text-brand ease-editorial h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
          />
        </summary>
        <dl className="space-y-4 pb-6 font-sans text-[13.5px] leading-[1.6]">
          {faqs.map((faq) => (
            <div key={faq.id} data-pdp-product-faq="true">
              <dt className="text-brand font-semibold">{faq.question}</dt>
              <dd className="text-secondary mt-1 whitespace-pre-line">{faq.answer}</dd>
            </div>
          ))}
          <div>
            <dt className="text-brand font-semibold">Are all bottles and decants 100% genuine?</dt>
            <dd className="text-secondary mt-1">
              Yes. Full bottles come sealed with verifiable batch codes, and 10 ml travel decants
              are drawn straight from authentic retail bottles.
            </dd>
          </div>
          <div>
            <dt className="text-brand font-semibold">
              How do Cash on Delivery and delivery times work?
            </dt>
            <dd className="text-secondary mt-1">
              Pay in BDT on delivery across all 64 districts: Inside Dhaka (Dhaka city) ৳70, 1–2
              days; Sub Dhaka (Savar, Keraniganj, Dhamrai, Dohar, Nawabganj, Gazipur, Narayanganj)
              ৳100, 1–2 days; Outside Dhaka (all other districts) ৳120, 3–5 days.
            </dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
