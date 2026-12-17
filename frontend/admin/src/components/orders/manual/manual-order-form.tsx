'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Loader2 } from 'lucide-react';
import {
  BangladeshPhoneRegex,
  ManualOrderSourceEnum,
  toLocalBdPhone,
  type AdminCustomerSuggestion,
  type AdminOrderDetail,
  type AdminVariantSearchItem,
  type ManualOrderSource,
} from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomerCard } from '@/components/orders/manual/customer-card';
import { DeliveryCard } from '@/components/orders/manual/delivery-card';
import { FieldError } from '@/components/orders/manual/field-error';
import { useOrderDraft } from '@/components/orders/manual/use-order-draft';
import { OrderDateField } from '@/components/orders/manual/order-date-field';
import { GiftLines } from '@/components/orders/manual/gift-lines';
import { OrderLineRow } from '@/components/orders/manual/order-line-row';
import { OrderSummaryPanel } from '@/components/orders/manual/order-summary-panel';
import { VariantPicker } from '@/components/orders/manual/variant-picker';
import {
  adminOrderKeys,
  createManualOrder,
  editAdminOrderDetails,
  editAdminOrderItems,
  listAdminDeliveryZones,
  lookupOrderCustomer,
  manualOrderKeys,
} from '@/lib/admin-orders-client';
import {
  buildManualOrderPayload,
  computeManualOrderSummary,
  customerSuggestionPatch,
  savedAddressPatch,
  emptyManualOrderDraft,
  lineMaxQuantity,
  zoneForDistrict,
  type ManualOrderFieldErrors,
  type ManualOrderLine,
} from '@/lib/manual-order';
import { ORDER_SOURCE_LABELS } from '@/lib/order-list-format';
import {
  ITEM_EDITABLE_STATUSES,
  buildOrderEditRequests,
  sendOrderEdit,
  type OrderEditDraft,
} from '@/lib/order-edit';
import { toDateTimeLocal } from '@/lib/order-date';
import { ApiError } from '@/lib/query-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { cn, formatBdt } from '@/lib/utils';

const FORM_ID = 'manual-order-form';

/** Maps the API's `{ errors: [{ field, message }] }` (Zod pipe) to form fields. */
function apiFieldErrors(error: unknown): ManualOrderFieldErrors {
  if (!(error instanceof ApiError) || error.status !== 400) return {};
  const details = error.details as { errors?: Array<{ field?: string; message?: string }> } | null;
  const result: ManualOrderFieldErrors = {};
  for (const issue of details?.errors ?? []) {
    const key = (issue.field ?? '').split('.')[0] as keyof ManualOrderFieldErrors;
    if (key && issue.message && !result[key]) result[key] = issue.message;
  }
  return result;
}

export interface ManualOrderFormProps {
  /** Edit an existing order instead of creating one. */
  editing?: { order: AdminOrderDetail; initial: OrderEditDraft } | undefined;
}

export function ManualOrderForm({ editing }: ManualOrderFormProps = {}): React.JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { role } = useAdminSession();
  const isEdit = Boolean(editing);
  /** Shipped or later: products, discount and delivery charge are read-only. */
  const shippedLocked = Boolean(editing && !ITEM_EDITABLE_STATUSES.has(editing.order.status));
  const itemsLocked = shippedLocked;
  const { draft, update, errors, setErrors, showErrors, leavingRef } = useOrderDraft(
    () =>
      editing?.initial ?? {
        ...emptyManualOrderDraft(),
        orderDate: toDateTimeLocal(new Date()),
        courierNote: '',
      },
  );
  /** Details already stored by an edit whose products then failed (F-39). */
  const savedDetailsRef = React.useRef<{ details: string | null }>({ details: null });

  const zonesQuery = useQuery({
    queryKey: ['admin', 'delivery-zones'],
    queryFn: listAdminDeliveryZones,
    staleTime: 5 * 60_000,
  });
  const zones = zonesQuery.data ?? [];
  const zone = zoneForDistrict(draft.deliveryDistrict, draft.deliveryCity, zones);
  /** Zone shown in the Delivery header: the chosen address's, else the order's current one. */
  const headerZone =
    zone ??
    (editing?.order.zone && !draft.deliveryDistrict
      ? { ...editing.order.zone, isActive: true }
      : null);
  const summary = computeManualOrderSummary(draft, zones);

  const localPhone = toLocalBdPhone(draft.customerPhone);
  const phoneValid = BangladeshPhoneRegex.test(localPhone);
  const lookupQuery = useQuery({
    queryKey: manualOrderKeys.customer(localPhone),
    queryFn: () => lookupOrderCustomer(localPhone),
    enabled: phoneValid && !isEdit,
    staleTime: 30_000,
  });
  const lookup = phoneValid && !isEdit ? lookupQuery.data : undefined;
  const blockedReason = lookup?.blockedReason ?? null;

  const paidLines = draft.items.filter((line) => !line.isGift);
  const addedIds = React.useMemo(
    () => new Set(draft.items.filter((l) => !l.isGift).map((l) => l.variant.variantId)),
    [draft.items],
  );
  /** Units the saved order already holds (edit): catalog stock no longer counts them. */
  const held = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of editing?.order.items ?? []) {
      map.set(item.variantId, (map.get(item.variantId) ?? 0) + item.quantity);
    }
    return map;
  }, [editing]);
  /** Units each variant's gift line takes, so the product picker shows what is left. */
  const giftReserved = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const l of draft.items) {
      if (l.isGift) map.set(l.variant.variantId, l.quantity);
    }
    for (const [variantId, units] of held) {
      map.set(variantId, (map.get(variantId) ?? 0) - units);
    }
    return map;
  }, [draft.items, held]);

  const addVariant = (variant: AdminVariantSearchItem, isGift = false): void =>
    update({
      items: [
        ...draft.items,
        {
          variant: { ...variant, stock: variant.stock + (held.get(variant.variantId) ?? 0) },
          quantity: 1,
          isGift,
        },
      ],
    });
  const setQuantity = (target: ManualOrderLine, quantity: number): void =>
    update({
      items: draft.items.map((line) =>
        line === target
          ? {
              ...line,
              quantity: Math.max(1, Math.min(quantity, lineMaxQuantity(draft.items, line))),
            }
          : line,
      ),
    });
  const setGiftPrice = (target: ManualOrderLine, giftPrice: string | undefined): void =>
    update({
      items: draft.items.map((line) => (line === target ? { ...line, giftPrice } : line)),
    });
  const removeLine = (target: ManualOrderLine): void =>
    update({ items: draft.items.filter((line) => line !== target) });
  const sharesVariant = (line: ManualOrderLine): boolean =>
    draft.items.some((l) => l !== line && l.variant.variantId === line.variant.variantId);

  /** The picked customer's saved addresses and which one fills the delivery fields. */
  const [savedAddresses, setSavedAddresses] = React.useState<AdminCustomerSuggestion['addresses']>(
    [],
  );
  const [savedAddressId, setSavedAddressId] = React.useState<string | null>(null);

  const pickCustomer = (customer: AdminCustomerSuggestion): void => {
    update(customerSuggestionPatch(customer, draft));
    setSavedAddresses(customer.addresses);
    setSavedAddressId(customer.addresses[0]?.id ?? null);
  };

  const pickSavedAddress = (saved: AdminCustomerSuggestion['addresses'][number] | null): void => {
    setSavedAddressId(saved?.id ?? null);
    update(
      saved
        ? savedAddressPatch(saved)
        : { deliveryDistrict: '', deliveryCity: '', deliveryAddress: '' },
    );
  };

  const mutation = useMutation({
    mutationFn: createManualOrder,
    onSuccess: async (result) => {
      leavingRef.current = true;
      toast.success(`Order ${result.orderNumber} placed (${formatBdt(result.totalAmount)}).`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminOrderKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'products'] }),
      ]);
      router.push(`/orders/${result.orderId}`);
    },
    onError: (error) => handleApiError(error, 'Could not place the order.'),
  });

  const editMutation = useMutation({
    mutationFn: (requests: Parameters<typeof sendOrderEdit>[0]) => {
      const id = editing!.order.id;
      return sendOrderEdit(
        requests,
        {
          details: (details) => editAdminOrderDetails(id, details),
          items: (items) => editAdminOrderItems(id, items),
        },
        savedDetailsRef.current,
      );
    },
    onSuccess: async () => {
      leavingRef.current = true;
      toast.success(`Order ${editing!.order.orderNumber} updated.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminOrderKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'products'] }),
      ]);
      router.push(`/orders/${editing!.order.id}`);
    },
    onError: (error) => handleApiError(error, 'Could not save the changes.'),
  });

  async function handleApiError(error: unknown, fallback: string): Promise<void> {
    // Customer and delivery changes went through; only products, discount or charge failed.
    const partial =
      (error as { detailsSaved?: boolean } | null)?.detailsSaved === true
        ? 'Customer and delivery changes were saved; products were not. '
        : '';
    const fieldErrors = apiFieldErrors(error);
    if (Object.keys(fieldErrors).length > 0) {
      showErrors(fieldErrors);
      toast.error(`${partial}Please fix the highlighted fields.`);
      return;
    }
    if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
      // Stock, availability or status changed since the form was opened.
      showErrors({ items: error.message });
      await queryClient.invalidateQueries({ queryKey: ['admin-orders', 'lookup', 'variants'] });
    }
    toast.error(partial + (error instanceof Error ? error.message : fallback));
  }

  const pending = mutation.isPending || editMutation.isPending;

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    if (pending) return;
    if (editing) {
      const requests = buildOrderEditRequests(draft, editing.initial, editing.order, zones);
      if (!requests.ok) {
        showErrors(requests.errors);
        toast.error('Please fix the highlighted fields.');
        return;
      }
      if (!requests.details && !requests.items) {
        toast.info('No changes to save.');
        return;
      }
      setErrors({});
      editMutation.mutate(requests);
      return;
    }
    const result = buildManualOrderPayload(draft, zones);
    if (!result.ok) {
      showErrors(result.errors);
      toast.error('Please fix the highlighted fields.');
      return;
    }
    if (blockedReason && role === 'owner' && !draft.blocklistOverrideReason.trim()) {
      showErrors({ blocklistOverrideReason: 'Give a reason to override the blocklist' });
      return;
    }
    setErrors({});
    mutation.mutate(result.payload);
  };

  const errorCount = Object.values(errors).filter(Boolean).length;
  const blockedForMe = Boolean(blockedReason) && role !== 'owner';

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-40 sm:px-8 sm:py-7 lg:pb-12">
      <Link
        href={editing ? `/orders/${editing.order.id}` : '/orders'}
        className="text-walnut hover:text-espresso inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {editing ? 'Back to order' : 'All orders'}
      </Link>
      <div>
        <h1 className="text-espresso text-2xl font-bold tracking-tight">
          {editing ? `Edit order ${editing.order.orderNumber}` : 'Manual Order'}
        </h1>
        <p className="text-walnut mt-1 text-sm">
          {editing
            ? shippedLocked
              ? 'This order has left the warehouse, so only customer, delivery and notes can change.'
              : 'Change any detail. Stock moves by the difference when you save; existing products keep the price they were sold at.'
            : 'Take an order by phone, WhatsApp, Facebook or in person. Stock is reserved when you place it.'}
        </p>
      </div>

      {errorCount > 0 ? (
        <div
          id="manual-order-errors"
          tabIndex={-1}
          role="alert"
          className="bg-status-danger-bg text-status-danger-ink rounded-md p-3 text-sm"
        >
          {errorCount === 1 ? '1 field needs attention.' : `${errorCount} fields need attention.`}
        </div>
      ) : null}

      <form
        id={FORM_ID}
        onSubmit={submit}
        noValidate
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]"
      >
        <div className="min-w-0 space-y-5">
          <CustomerCard
            draft={draft}
            update={update}
            errors={errors}
            isEdit={isEdit}
            role={role}
            lookup={lookup}
            checking={phoneValid && lookupQuery.isFetching && !lookup}
            onPickCustomer={pickCustomer}
            onPhoneChange={() => {
              setSavedAddresses([]);
              setSavedAddressId(null);
            }}
          />
          <DeliveryCard
            draft={draft}
            update={update}
            errors={errors}
            editing={editing}
            itemsLocked={itemsLocked}
            zones={zones}
            zone={zone}
            headerZone={headerZone}
            savedAddresses={savedAddresses}
            savedAddressId={savedAddressId}
            onPickSavedAddress={pickSavedAddress}
          />

          {/* Products */}
          <Card>
            <CardHeader>
              <CardTitle>Products</CardTitle>
            </CardHeader>
            <CardBody className="space-y-3">
              {itemsLocked ? (
                <p className="bg-linen text-walnut rounded-md p-3 text-sm">
                  {shippedLocked
                    ? 'Products and prices can only change while the order is Pending, Confirmed or Processing.'
                    : null}
                </p>
              ) : (
                <VariantPicker
                  addedIds={addedIds}
                  reserved={giftReserved}
                  onAdd={(variant) => addVariant(variant)}
                  invalid={Boolean(errors.items)}
                  describedBy="manual-items-error"
                />
              )}
              <FieldError id="manual-items-error" message={errors.items} />
              {draft.items.length === 0 ? (
                <p className="text-walnut border-ledger rounded-md border border-dashed p-6 text-center text-sm">
                  Search above to add a product, or add a free gift below. Prices and stock come
                  from the catalog.
                </p>
              ) : paidLines.length > 0 ? (
                <ul className="divide-ledger divide-y">
                  {paidLines.map((line) => (
                    <OrderLineRow
                      key={line.variant.variantId}
                      line={line}
                      max={lineMaxQuantity(draft.items, line)}
                      shared={sharesVariant(line)}
                      locked={itemsLocked}
                      onQuantity={(quantity) => setQuantity(line, quantity)}
                      onRemove={() => removeLine(line)}
                    />
                  ))}
                </ul>
              ) : null}
              <GiftLines
                items={draft.items}
                locked={itemsLocked}
                canAdd={!itemsLocked}
                held={held}
                onAdd={(variant) => addVariant(variant, true)}
                onQuantity={setQuantity}
                onRemove={removeLine}
                onGiftPrice={setGiftPrice}
              />
            </CardBody>
          </Card>

          {/* Order details */}
          <Card>
            <CardHeader>
              <CardTitle>Order details</CardTitle>
            </CardHeader>
            <CardBody className="space-y-4">
              {isEdit ? null : (
                <>
                  <fieldset>
                    <legend className="text-espresso mb-2 text-sm font-medium">
                      Order came from
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {ManualOrderSourceEnum.options.map((source: ManualOrderSource) => (
                        <label
                          key={source}
                          className={cn(
                            'focus-within:ring-focus-ring flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2',
                            draft.source === source
                              ? 'border-espresso bg-linen text-espresso font-medium'
                              : 'border-strong text-walnut hover:border-walnut',
                          )}
                        >
                          <input
                            type="radio"
                            name="source"
                            value={source}
                            checked={draft.source === source}
                            onChange={() => update({ source })}
                            className="accent-btn-blue"
                          />
                          {ORDER_SOURCE_LABELS[source]}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend className="text-espresso mb-2 text-sm font-medium">Start as</legend>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ['confirmed', 'Confirmed (already agreed with the customer)'],
                          ['pending', 'Pending (call to confirm later)'],
                        ] as const
                      ).map(([status, label]) => (
                        <label
                          key={status}
                          className={cn(
                            'focus-within:ring-focus-ring flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2',
                            draft.initialStatus === status
                              ? 'border-espresso bg-linen text-espresso font-medium'
                              : 'border-strong text-walnut hover:border-walnut',
                          )}
                        >
                          <input
                            type="radio"
                            name="initialStatus"
                            value={status}
                            checked={draft.initialStatus === status}
                            onChange={() => update({ initialStatus: status })}
                            className="accent-btn-blue"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </>
              )}
              <OrderDateField
                value={draft.orderDate}
                onChange={(orderDate) => update({ orderDate })}
                error={errors.orderDate}
                initialValue={editing?.initial.orderDate}
              />
              <div className="space-y-1.5">
                <Label htmlFor="manual-note">Order note (printed on the invoice)</Label>
                <Textarea
                  id="manual-note"
                  rows={2}
                  maxLength={500}
                  placeholder="e.g. Call before delivery"
                  value={draft.note}
                  onChange={(e) => update({ note: e.target.value })}
                />
              </div>
              {isEdit ? (
                <div className="space-y-1.5">
                  <Label htmlFor="manual-courier-note">Courier note (internal, not printed)</Label>
                  <Textarea
                    id="manual-courier-note"
                    rows={2}
                    maxLength={500}
                    value={draft.courierNote}
                    onChange={(e) => update({ courierNote: e.target.value })}
                  />
                </div>
              ) : null}
            </CardBody>
          </Card>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-6">
          <OrderSummaryPanel
            draft={draft}
            summary={summary}
            zoneLabel={headerZone ? formatBdt(Number(headerZone.charge)) : null}
            onChange={update}
            errors={{
              discount: errors.discount,
              deliveryChargeOverride: errors.deliveryChargeOverride,
            }}
            submitting={pending}
            formId={FORM_ID}
            locked={itemsLocked}
            submitLabel={editing ? 'Save changes' : undefined}
          />
        </aside>
      </form>

      {/* Phones and tablets: total and submit stay in reach (above the bottom nav). */}
      <div className="border-ledger bg-paper fixed inset-x-0 bottom-14 z-20 flex items-center justify-between gap-3 border-t px-4 py-3 lg:hidden">
        <span className="text-sm">
          <span className="text-walnut block text-xs">Total (COD)</span>
          <span className="text-espresso text-base font-semibold tabular-nums">
            {formatBdt(summary.total)}
          </span>
        </span>
        <Button
          type="submit"
          form={FORM_ID}
          variant="save"
          size="lg"
          disabled={pending || blockedForMe}
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {editing ? 'Save changes' : 'Place order'}
        </Button>
      </div>
    </div>
  );
}
