'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { ManualOrderDraft, ManualOrderSummary } from '@/lib/manual-order';
import { formatBdt } from '@/lib/utils';

export interface OrderSummaryPanelProps {
  draft: ManualOrderDraft;
  summary: ManualOrderSummary;
  zoneLabel: string | null;
  onChange: (patch: Partial<ManualOrderDraft>) => void;
  errors: { discount?: string | undefined; deliveryChargeOverride?: string | undefined };
  submitting: boolean;
  formId: string;
  /** Discount and delivery charge are read-only (order shipped or later). */
  locked?: boolean | undefined;
  /** Button text; defaults to "Place confirmed/pending order". */
  submitLabel?: string | undefined;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <dt className="text-walnut">{label}</dt>
      <dd className="text-espresso text-right tabular-nums">{children}</dd>
    </div>
  );
}

/** Totals, extra discount and delivery override; sticky beside the form on wide screens. */
export function OrderSummaryPanel({
  draft,
  summary,
  zoneLabel,
  onChange,
  errors,
  submitting,
  formId,
  locked = false,
  submitLabel,
}: OrderSummaryPanelProps): React.JSX.Element {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
        <span className="text-walnut text-sm tabular-nums">
          {summary.units} {summary.units === 1 ? 'unit' : 'units'}
        </span>
      </CardHeader>
      <CardBody className="space-y-4">
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="manual-discount-type">Extra discount</Label>
            <Select
              id="manual-discount-type"
              disabled={locked}
              value={draft.discountType}
              onChange={(e) =>
                onChange({
                  discountType: e.target.value as ManualOrderDraft['discountType'],
                  ...(e.target.value === 'none' ? { discountValue: '' } : {}),
                })
              }
            >
              <option value="none">No extra discount</option>
              <option value="fixed_amount">Amount (৳)</option>
              <option value="percentage">Percent (%)</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="manual-discount-value">Value</Label>
            <Input
              id="manual-discount-value"
              inputMode="decimal"
              disabled={locked || draft.discountType === 'none'}
              value={draft.discountValue}
              onChange={(e) => onChange({ discountValue: e.target.value })}
              aria-invalid={errors.discount ? true : undefined}
              aria-describedby={errors.discount ? 'manual-discount-error' : undefined}
              placeholder={draft.discountType === 'percentage' ? '10' : '200'}
            />
          </div>
          {errors.discount ? (
            <p id="manual-discount-error" className="text-status-danger-ink col-span-2 text-xs">
              {errors.discount}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="manual-delivery-override">Delivery charge (optional)</Label>
          <Input
            id="manual-delivery-override"
            disabled={locked}
            inputMode="decimal"
            value={draft.deliveryOverride}
            onChange={(e) => onChange({ deliveryOverride: e.target.value })}
            placeholder={zoneLabel ? `Zone charge: ${zoneLabel}` : 'Choose a district first'}
            aria-invalid={errors.deliveryChargeOverride ? true : undefined}
            aria-describedby="manual-delivery-help"
          />
          <p
            id="manual-delivery-help"
            className={
              errors.deliveryChargeOverride
                ? 'text-status-danger-ink text-xs'
                : 'text-muted text-xs'
            }
          >
            {errors.deliveryChargeOverride ??
              'Leave empty to use the zone charge. Enter 0 for free delivery.'}
          </p>
        </div>

        <dl className="border-ledger border-t pt-3">
          <Row label="Subtotal">{formatBdt(summary.subtotal)}</Row>
          {summary.giftUnits > 0 ? (
            <div className="flex justify-between gap-4 py-1 text-sm">
              <dt className="text-walnut">
                Gifts · {summary.giftUnits} {summary.giftUnits === 1 ? 'item' : 'items'}
                {summary.giftTotal > 0 ? ' (included)' : ''}
                <span className="text-muted block text-xs">
                  worth {formatBdt(summary.giftWorth)}
                </span>
              </dt>
              <dd className="text-espresso text-right tabular-nums">
                {summary.giftTotal > 0 ? formatBdt(summary.giftTotal) : 'Free'}
              </dd>
            </div>
          ) : null}
          {summary.productDiscount > 0 ? (
            <Row label="Product discounts (included)">− {formatBdt(summary.productDiscount)}</Row>
          ) : null}
          {summary.extraDiscount > 0 ? (
            <Row label="Extra discount">− {formatBdt(summary.extraDiscount)}</Row>
          ) : null}
          <Row label="Delivery">
            {summary.delivery === null ? '—' : formatBdt(summary.delivery)}
          </Row>
          <div className="border-ledger mt-1 flex justify-between border-t pt-2.5 text-base font-semibold">
            <span className="text-espresso">Total (COD)</span>
            <span className="text-espresso tabular-nums">{formatBdt(summary.total)}</span>
          </div>
        </dl>

        <Button
          type="submit"
          form={formId}
          variant="save"
          size="lg"
          className="hidden w-full lg:inline-flex"
          disabled={submitting}
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {submitLabel ??
            (draft.initialStatus === 'confirmed' ? 'Place confirmed order' : 'Place pending order')}
        </Button>
      </CardBody>
    </Card>
  );
}
