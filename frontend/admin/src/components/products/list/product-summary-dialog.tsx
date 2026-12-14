'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ExternalLink, Package, Pencil, RefreshCw } from 'lucide-react';
import { computeNetVariantPrice } from '@ruvlora/shared';
import { Button, buttonVariants } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  getAdminProduct,
  type AdminProductListItem,
  type AdminProductRecord,
} from '@/lib/admin-products-client';
import { storefrontProductUrl } from '@/lib/env';
import { useCan } from '@/lib/use-admin-session';
import { formatDiscountLabel, formatListDate } from '@/lib/product-list-format';
import { cn, formatBdt } from '@/lib/utils';

const VARIANT_TYPE_LABELS: Record<string, string> = {
  full_presentation: 'Full bottle',
  tester_unit: 'Tester',
  decant: 'Decant',
};

const humanize = (value: string | null | undefined): string =>
  value ? value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '—';

const money = (value: string | null | undefined): string => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? formatBdt(n) : '—';
};

/** Plain text of a Tiptap document, one entry per block. Never rendered as HTML. */
export function tiptapToParagraphs(doc: unknown): string[] {
  const textOf = (node: unknown): string => {
    if (!node || typeof node !== 'object') return '';
    const { text, content } = node as { text?: unknown; content?: unknown };
    if (typeof text === 'string') return text;
    return Array.isArray(content) ? content.map(textOf).join('') : '';
  };
  const blocks = (doc as { content?: unknown } | null)?.content;
  return Array.isArray(blocks)
    ? blocks
        .map(textOf)
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <section className="space-y-2">
      <h3 className="text-espresso text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Facts({ items }: { items: Array<[string, React.ReactNode]> }): React.JSX.Element {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3 sm:block">
          <dt className="text-muted text-xs">{label}</dt>
          <dd className="text-espresso text-right sm:text-left">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Chips({ values }: { values: string[] }): React.JSX.Element {
  if (values.length === 0) return <p className="text-muted text-sm">None</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {values.map((value) => (
        <li key={value} className="bg-linen text-espresso rounded-sm px-2 py-0.5 text-xs">
          {value}
        </li>
      ))}
    </ul>
  );
}

export function ProductSummary({ product }: { product: AdminProductRecord }): React.JSX.Element {
  const seesCost = useCan('products.costPrice');
  const primary = product.images.find((img) => img.isPrimary) ?? product.images[0];
  const description = tiptapToParagraphs(product.descriptionJson);
  const notesBy = (tier: 'top' | 'heart' | 'base') =>
    product.notes.filter((n) => n.noteType === tier).map((n) => n.name);

  return (
    <div className="space-y-6">
      <div className="flex gap-4">
        <div className="bg-linen border-ledger flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border">
          {primary ? (
            <img
              src={primary.imageUrl}
              alt={primary.altText ?? ''}
              className="h-full w-full object-cover"
            />
          ) : (
            <Package className="text-muted h-6 w-6" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-walnut text-sm">{product.brandName ?? 'No brand'}</p>
          <p className="text-espresso text-lg leading-snug font-semibold">{product.name}</p>
          <p className="text-muted font-mono text-xs break-all">/{product.slug}</p>
          <span
            className={cn(
              'inline-block rounded-sm px-1.5 py-0.5 text-xs font-medium',
              product.isActive
                ? 'bg-status-info-bg text-status-info-ink'
                : 'bg-linen text-espresso',
            )}
          >
            {product.isActive ? 'Published' : 'Draft'}
          </span>
        </div>
      </div>

      {product.shortDescription ? (
        <p className="text-espresso text-sm">{product.shortDescription}</p>
      ) : null}

      <Section title="Details">
        <Facts
          items={[
            ['Concentration', product.concentration],
            ['Gender', humanize(product.gender)],
            ['Scent family', product.scentFamily ?? '—'],
            ['Longevity', humanize(product.longevity)],
            ['Seasons', product.seasons.join(', ') || '—'],
            ['Occasions', product.occasions.join(', ') || '—'],
            ['SKU prefix', product.skuPrefix ?? '—'],
            ['Stock status', humanize(product.stockStatus)],
            ['Featured', product.isFeatured ? 'Yes' : 'No'],
            ['New arrival', product.isNewArrival ? 'Yes' : 'No'],
            ['Created', formatListDate(product.createdAt)],
            ['Updated', formatListDate(product.updatedAt)],
          ]}
        />
      </Section>

      <Section title="Pricing">
        <Facts
          items={[
            ...(seesCost
              ? [['Base purchase price', money(product.basePurchasePrice)] as [string, string]]
              : []),
            ['Base selling price', money(product.basePrice)],
            ['Discount', formatDiscountLabel(product.discountType, product.discountValue)],
          ]}
        />
      </Section>

      <Section title={`Variants (${product.variants.length})`}>
        {product.variants.length === 0 ? (
          <p className="text-muted text-sm">No variants yet.</p>
        ) : (
          <div className="border-ledger overflow-x-auto rounded-md border">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-linen text-espresso">
                <tr>
                  {[
                    'Type',
                    'SKU',
                    'Size',
                    ...(seesCost ? ['P. Price'] : []),
                    'S. Price',
                    'Discount',
                    'Final',
                    'Stock',
                  ].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-ledger divide-y">
                {product.variants.map((v) => {
                  const net = computeNetVariantPrice(
                    Number(v.price),
                    v.discountType,
                    Number(v.discountValue ?? 0),
                  );
                  return (
                    <tr key={v.id} className={cn(!v.isActive && 'opacity-50')}>
                      <td className="px-3 py-2">
                        {VARIANT_TYPE_LABELS[v.variantType] ?? v.variantType}
                        {v.isMain ? <span className="text-muted"> · main</span> : null}
                        {v.variantName ? (
                          <span className="text-muted block">{v.variantName}</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 font-mono">{v.sku}</td>
                      <td className="px-3 py-2 tabular-nums">{v.volumeMl} ml</td>
                      {seesCost ? (
                        <td className="px-3 py-2 tabular-nums">{money(v.purchasePrice)}</td>
                      ) : null}
                      <td className="px-3 py-2 tabular-nums">{money(v.price)}</td>
                      <td className="px-3 py-2">
                        {formatDiscountLabel(v.discountType, v.discountValue)}
                      </td>
                      <td className="px-3 py-2 font-medium tabular-nums">
                        {net > 0 ? formatBdt(net) : '—'}
                      </td>
                      <td className="px-3 py-2 tabular-nums">{v.stockQuantity}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Fragrance notes">
        <Facts
          items={[
            ['Top', notesBy('top').join(', ') || '—'],
            ['Heart', notesBy('heart').join(', ') || '—'],
            ['Base', notesBy('base').join(', ') || '—'],
          ]}
        />
      </Section>

      <Section title="Highlights">
        <Chips values={product.features} />
      </Section>

      <Section title="Tags">
        <Chips values={product.tags} />
      </Section>

      {description.length > 0 ? (
        <Section title="Description">
          <div className="text-espresso space-y-2 text-sm">
            {description.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </Section>
      ) : null}

      <Section title={`Images (${product.images.length})`}>
        {product.images.length === 0 ? (
          <p className="text-muted text-sm">No images yet. Add them on the Media tab.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {product.images.map((img) => (
              <li
                key={img.id}
                className={cn(
                  'bg-linen h-16 w-16 overflow-hidden rounded-md border',
                  img.isPrimary ? 'border-btn-blue border-2' : 'border-ledger',
                )}
              >
                <img
                  src={img.imageUrl}
                  alt={img.altText ?? ''}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {product.faqs.length > 0 ? (
        <Section title={`FAQ (${product.faqs.length})`}>
          <dl className="space-y-2 text-sm">
            {product.faqs.map((faq) => (
              <div key={faq.id}>
                <dt className="text-espresso font-medium">{faq.question}</dt>
                <dd className="text-walnut whitespace-pre-line">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </Section>
      ) : null}

      {product.relatedProducts.length > 0 ? (
        <Section title="Related products">
          <Chips values={product.relatedProducts.map((r) => r.name)} />
        </Section>
      ) : null}

      <Section title="SEO">
        <Facts
          items={[
            ['Meta title', product.metaTitle ?? '—'],
            ['Meta description', product.metaDescription ?? '—'],
          ]}
        />
      </Section>
    </div>
  );
}

export function ProductSummaryDialog({
  item,
  onClose,
}: {
  item: AdminProductListItem;
  onClose: () => void;
}): React.JSX.Element {
  const query = useQuery({
    queryKey: ['admin', 'products', 'detail', item.id],
    queryFn: () => getAdminProduct(item.id),
  });
  const storefrontUrl = item.isActive ? storefrontProductUrl(item.slug) : null;

  return (
    <Modal
      title={item.name}
      description="Product summary"
      onClose={onClose}
      className="sm:max-w-3xl"
      footer={
        <>
          {storefrontUrl ? (
            <a
              href={storefrontUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'outline' })}
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              View on storefront
            </a>
          ) : null}
          <Link
            href={`/products/${item.id}/information`}
            className={buttonVariants({ variant: 'save' })}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit product
          </Link>
        </>
      }
    >
      {query.isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading product">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-linen h-10 animate-pulse rounded-md" />
          ))}
        </div>
      ) : query.isError || !query.data ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
          <p className="text-espresso text-sm font-semibold">Couldn’t load this product</p>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <ProductSummary product={query.data} />
      )}
    </Modal>
  );
}
