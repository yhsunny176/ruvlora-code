import * as React from 'react';
import { Plus } from 'lucide-react';
import type { ProductDetail } from '@/lib/product-details';
import { cn } from '@/lib/utils';

export interface ProductDetailsAccordionProps {
  product: ProductDetail;
  className?: string;
}

/**
 * Pure React Server Component rendering Fragrance Specifications, Scent Story,
 * and Bangladesh COD/Authenticity FAQs using native `<details>` / `<summary>`.
 * Zero client JS hydration (`Task 4.3b`).
 */
export function ProductDetailsAccordion({
  product,
  className,
}: ProductDetailsAccordionProps): React.JSX.Element {
  const availableSizesText = product.variants.map((v) => `${v.sizeMl} ml`).join(' · ');

  return (
    <div data-pdp-accordion="true" className={cn('border-hairline border-b', className)}>
      {/* 1. Fragrance Specifications */}
      <details open className="group border-hairline border-t">
        <summary className="focus-visible:outline-focus text-brand flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-sans text-[16px] font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden">
          <span>Fragrance Specifications</span>
          <Plus
            aria-hidden="true"
            className="text-brand ease-editorial h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
          />
        </summary>
        <div className="pb-5">
          <dl className="grid grid-cols-1 gap-y-2.5 font-sans text-[13.5px] sm:grid-cols-2 sm:gap-x-6">
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-secondary text-[12px]">Brand House</dt>
              <dd className="text-brand font-medium">{product.brand}</dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-secondary text-[12px]">Concentration</dt>
              <dd className="text-brand font-medium">{product.concentrationLabel}</dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-secondary text-[12px]">Gender Profile</dt>
              <dd className="text-brand font-medium">{product.genderLabel}</dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-secondary text-[12px]">Category</dt>
              <dd className="text-brand font-medium">{product.categoryLabel}</dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-secondary text-[12px]">Bottle Formats</dt>
              <dd className="text-brand font-medium tabular-nums">{availableSizesText}</dd>
            </div>
            <div className="flex justify-between gap-2 sm:block">
              <dt className="text-secondary text-[12px]">Authenticity</dt>
              <dd className="text-brand font-medium">100% Genuine · Batch Verifiable</dd>
            </div>
          </dl>
        </div>
      </details>

      {/* 2. The Scent Story (static editorial prose, zero hydration) */}
      <details open className="group border-hairline border-t">
        <summary className="focus-visible:outline-focus text-brand flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-sans text-[16px] font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden">
          <span>The Scent Story</span>
          <Plus
            aria-hidden="true"
            className="text-brand ease-editorial h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
          />
        </summary>
        <div className="text-secondary space-y-3 pb-5 font-sans text-[14px] leading-[1.7]">
          {product.storyParagraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </details>

      {/* 3. Delivery, COD & Authenticity FAQ */}
      <details className="group border-hairline border-t">
        <summary className="focus-visible:outline-focus text-brand flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-sans text-[16px] font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden">
          <span>Delivery, COD &amp; Authenticity FAQ</span>
          <Plus
            aria-hidden="true"
            className="text-brand ease-editorial h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
          />
        </summary>
        <dl className="space-y-4 pb-5 font-sans text-[13.5px] leading-[1.6]">
          <div>
            <dt className="text-brand font-semibold">
              Are Ruvlora perfumes and 10 ml decants 100% authentic?
            </dt>
            <dd className="text-secondary mt-1">
              Yes. Every full bottle arrives sealed from authorized distributors with verifiable
              batch codes, and 10 ml travel decants are drawn directly from authentic retail bottles
              into fine-mist glass atomizers.
            </dd>
          </div>
          <div>
            <dt className="text-brand font-semibold">
              How does Cash on Delivery work across Bangladesh?
            </dt>
            <dd className="text-secondary mt-1">
              You pay in BDT upon delivery—no advance payment required. Delivery is ৳80 Inside Dhaka
              (24–48h), ৳120 in Sub-Dhaka (2–3 days), and ৳150 Outside Dhaka (3–4 days) across all
              64 districts.
            </dd>
          </div>
          <div>
            <dt className="text-brand font-semibold">
              Can I inspect the parcel before paying the rider?
            </dt>
            <dd className="text-secondary mt-1">
              You may check the outer bottle box, seal, and batch code on delivery. Sealed bottles
              remain eligible for return within 7 days if unopened.
            </dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
