'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useProductEditorContext } from '@/components/products/product-editor-context';

export interface ProductNextStepPanelProps {
  stepNumber: number;
  title: string;
  description: string;
  prevSegment: string;
  prevLabel: string;
  nextSegment?: string | undefined;
  nextLabel?: string | undefined;
}

export function ProductNextStepPanel({
  stepNumber,
  title,
  description,
  prevSegment,
  prevLabel,
  nextSegment,
  nextLabel,
}: ProductNextStepPanelProps): React.JSX.Element {
  const { product } = useProductEditorContext();
  const productId = product?.id ?? '';

  return (
    <div className="border-strong bg-paper shadow-sheet space-y-5 rounded-lg border p-6 sm:p-8">
      <div className="border-ledger flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <div>
          <h2 className="text-espresso text-lg font-semibold">{title}</h2>
          <p className="text-walnut mt-1 text-sm">{description}</p>
        </div>
        <Badge variant="neutral">Step {stepNumber} of 6</Badge>
      </div>

      {product ? (
        <div className="border-status-success-border bg-status-success-bg text-status-success-ink flex items-center gap-2 rounded-md border px-4 py-3 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Product record <strong className="font-semibold">{product.name}</strong> is saved in
            PostgreSQL and ready for {title}.
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Link href={`/products/${productId}/${prevSegment}`}>
          <Button variant="outline" size="md">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to {prevLabel}</span>
          </Button>
        </Link>

        {nextSegment && nextLabel ? (
          <Link href={`/products/${productId}/${nextSegment}`}>
            <Button variant="primary" size="md">
              <span>Continue to {nextLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        ) : null}
      </div>
    </div>
  );
}
