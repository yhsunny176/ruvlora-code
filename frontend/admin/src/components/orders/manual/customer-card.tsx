'use client';

import * as React from 'react';
import { AlertTriangle, Loader2, ShieldAlert, UserCheck } from 'lucide-react';
import type { AdminCustomerLookup, AdminCustomerSuggestion } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomerSearchField } from '@/components/orders/manual/customer-search-field';
import { ExistingCustomerPicker } from '@/components/orders/manual/existing-customer-picker';
import { FieldError } from '@/components/orders/manual/field-error';
import type { UpdateOrderDraft } from '@/components/orders/manual/use-order-draft';
import type { OrderEditDraft, OrderEditFieldErrors } from '@/lib/order-edit';

export interface CustomerCardProps {
  draft: OrderEditDraft;
  update: UpdateOrderDraft;
  errors: OrderEditFieldErrors;
  isEdit: boolean;
  role: string | undefined;
  /** Saved customer and order history for the typed phone (new orders only). */
  lookup: AdminCustomerLookup | undefined;
  /** The phone lookup is running. */
  checking: boolean;
  onPickCustomer: (customer: AdminCustomerSuggestion) => void;
  /** A retyped number may be someone else: the form drops the picked customer's addresses. */
  onPhoneChange: () => void;
}

export function CustomerCard({
  draft,
  update,
  errors,
  isEdit,
  role,
  lookup,
  checking,
  onPickCustomer,
  onPhoneChange,
}: CustomerCardProps): React.JSX.Element {
  const blockedReason = lookup?.blockedReason ?? null;

  const applySavedDetails = (): void => {
    const saved = lookup?.customer;
    if (!saved) return;
    update({
      customerName: saved.name,
      customerEmail: saved.email ?? draft.customerEmail,
      deliveryAddress: saved.defaultAddress ?? draft.deliveryAddress,
      deliveryCity: saved.defaultCity ?? draft.deliveryCity,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Customer</CardTitle>
      </CardHeader>
      <CardBody className="space-y-4">
        {!isEdit ? (
          <div className="border-ledger space-y-1.5 border-b pb-4">
            <Label htmlFor="manual-existing-customer">Find existing customer</Label>
            <ExistingCustomerPicker id="manual-existing-customer" onPick={onPickCustomer} />
            <p className="text-walnut text-xs">
              Picking one fills the details below. For a new customer, just fill them in.
            </p>
          </div>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor="manual-phone">Phone number</Label>
          <div className="max-w-xs">
            <CustomerSearchField
              field="phone"
              searchEnabled={!isEdit}
              id="manual-phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="01XXXXXXXXX"
              value={draft.customerPhone}
              onValueChange={(customerPhone) => {
                update({ customerPhone });
                onPhoneChange();
              }}
              onPick={onPickCustomer}
              aria-invalid={errors.customerPhone ? true : undefined}
              aria-describedby="manual-phone-hint manual-phone-error"
              className="tabular-nums"
            />
          </div>
          {isEdit ? null : (
            <p id="manual-phone-hint" className="text-walnut text-xs">
              Type any 4+ digits (e.g. the last 4) or a name below to find a past customer.
            </p>
          )}
          <FieldError id="manual-phone-error" message={errors.customerPhone} />
        </div>

        {checking ? (
          <p className="text-walnut flex items-center gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Checking this number…
          </p>
        ) : null}

        {blockedReason ? (
          <div className="bg-status-danger-bg text-status-danger-ink space-y-2 rounded-md p-3 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              This number is blocklisted: {blockedReason}
            </p>
            {role === 'owner' ? (
              <div className="space-y-1.5">
                <Label htmlFor="manual-override" className="text-status-danger-ink">
                  Override reason (owner only, saved in the order history)
                </Label>
                <Textarea
                  id="manual-override"
                  rows={2}
                  maxLength={300}
                  value={draft.blocklistOverrideReason}
                  onChange={(e) => update({ blocklistOverrideReason: e.target.value })}
                  aria-invalid={errors.blocklistOverrideReason ? true : undefined}
                  aria-describedby="manual-override-error"
                />
                <FieldError id="manual-override-error" message={errors.blocklistOverrideReason} />
              </div>
            ) : (
              <p>Only the owner can place an order for this number.</p>
            )}
          </div>
        ) : null}

        {lookup && !blockedReason ? (
          <div className="bg-linen flex flex-wrap items-center justify-between gap-2 rounded-md p-3 text-sm">
            {lookup.found ? (
              <>
                <span className="text-espresso flex items-center gap-2">
                  <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Returning customer: {lookup.customer?.name} · {lookup.orders.total}{' '}
                  {lookup.orders.total === 1 ? 'order' : 'orders'} (delivered{' '}
                  {lookup.orders.delivered}, returned {lookup.orders.returned}, cancelled{' '}
                  {lookup.orders.cancelled})
                </span>
                <Button type="button" variant="outline" size="sm" onClick={applySavedDetails}>
                  Use saved details
                </Button>
              </>
            ) : (
              <span className="text-walnut">New customer: no earlier orders on this number.</span>
            )}
            {lookup.orders.returned + lookup.orders.cancelled >= 2 ? (
              <span className="text-status-danger-ink flex w-full items-center gap-1.5 text-xs font-medium">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Several returned or cancelled orders: confirm carefully.
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="manual-name">Name</Label>
            <CustomerSearchField
              field="name"
              searchEnabled={!isEdit}
              id="manual-name"
              autoComplete="off"
              value={draft.customerName}
              onValueChange={(customerName) => update({ customerName })}
              onPick={onPickCustomer}
              aria-invalid={errors.customerName ? true : undefined}
              aria-describedby="manual-name-error"
            />
            <FieldError id="manual-name-error" message={errors.customerName} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="manual-email">Email (optional)</Label>
            <Input
              id="manual-email"
              type="email"
              autoComplete="off"
              value={draft.customerEmail}
              onChange={(e) => update({ customerEmail: e.target.value })}
              aria-invalid={errors.customerEmail ? true : undefined}
              aria-describedby="manual-email-error"
            />
            <FieldError id="manual-email-error" message={errors.customerEmail} />
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
