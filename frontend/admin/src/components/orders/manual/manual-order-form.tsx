'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Minus,
  Package,
  Plus,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  BANGLADESH_DISTRICTS,
  BangladeshPhoneRegex,
  ManualOrderSourceEnum,
  getUpazilasForDistrict,
  toLocalBdPhone,
  type AdminCustomerSuggestion,
  type AdminOrderDetail,
  type AdminVariantSearchItem,
  type ManualOrderSource,
} from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AreaComboboxField } from '@/components/orders/manual/area-combobox-field';
import { CustomerSearchField } from '@/components/orders/manual/customer-search-field';
import { ExistingCustomerPicker } from '@/components/orders/manual/existing-customer-picker';
import { SavedAddressChooser } from '@/components/orders/manual/saved-address-chooser';
import { OrderDateField } from '@/components/orders/manual/order-date-field';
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
  zoneForDistrict,
  type ManualOrderFieldErrors,
} from '@/lib/manual-order';
import { ORDER_SOURCE_LABELS } from '@/lib/order-list-format';
import {
  ITEM_EDITABLE_STATUSES,
  buildOrderEditRequests,
  type OrderEditDraft,
  type OrderEditFieldErrors,
} from '@/lib/order-edit';
import { ApiError } from '@/lib/query-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { cn, formatBdt } from '@/lib/utils';

const FORM_ID = 'manual-order-form';

/** Which error(s) each draft field owns. */
const FIELD_ERROR_KEYS: Record<keyof OrderEditDraft, ReadonlyArray<keyof OrderEditFieldErrors>> = {
  courierNote: ['courierNote'],
  customerName: ['customerName'],
  customerPhone: ['customerPhone', 'blocklistOverrideReason'],
  customerEmail: ['customerEmail'],
  deliveryAddress: ['deliveryAddress'],
  deliveryDistrict: ['deliveryDistrict', 'deliveryZoneId'],
  deliveryCity: ['deliveryCity'],
  items: ['items'],
  source: ['source'],
  initialStatus: ['initialStatus'],
  discountType: ['discount'],
  discountValue: ['discount'],
  deliveryOverride: ['deliveryChargeOverride'],
  note: ['note'],
  blocklistOverrideReason: ['blocklistOverrideReason'],
  orderDate: ['orderDate'],
};

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <p id={id} className="text-status-danger-ink text-xs">
      {message}
    </p>
  ) : null;
}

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
  const itemsLocked = Boolean(editing && !ITEM_EDITABLE_STATUSES.has(editing.order.status));
  const [draft, setDraft] = React.useState<OrderEditDraft>(
    () => editing?.initial ?? { ...emptyManualOrderDraft(), courierNote: '' },
  );
  const [errors, setErrors] = React.useState<OrderEditFieldErrors>({});
  const [dirty, setDirty] = React.useState(false);
  const leavingRef = React.useRef(false);

  const update = React.useCallback((patch: Partial<OrderEditDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    // Editing a field clears its error; the rest stay until the next submit.
    const cleared = Object.keys(patch).flatMap(
      (key) => FIELD_ERROR_KEYS[key as keyof OrderEditDraft],
    );
    setErrors((prev) => {
      if (!cleared.some((key) => prev[key])) return prev;
      const next = { ...prev };
      for (const key of cleared) delete next[key];
      return next;
    });
  }, []);

  // Warn before closing the tab with an unfinished order.
  React.useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (leavingRef.current) return;
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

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

  const upazilas = getUpazilasForDistrict(draft.deliveryDistrict);
  const addedIds = React.useMemo(
    () => new Set(draft.items.map((line) => line.variant.variantId)),
    [draft.items],
  );

  const addVariant = (variant: AdminVariantSearchItem): void =>
    update({ items: [...draft.items, { variant, quantity: 1 }] });
  const setQuantity = (variantId: string, quantity: number): void =>
    update({
      items: draft.items.map((line) =>
        line.variant.variantId === variantId
          ? { ...line, quantity: Math.max(1, Math.min(quantity, line.variant.stock, 50)) }
          : line,
      ),
    });
  const removeLine = (variantId: string): void =>
    update({ items: draft.items.filter((line) => line.variant.variantId !== variantId) });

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
    mutationFn: async (requests: { details?: unknown; items?: unknown }) => {
      const id = editing!.order.id;
      if (requests.details) await editAdminOrderDetails(id, requests.details as never);
      if (requests.items) await editAdminOrderItems(id, requests.items as never);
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
    const fieldErrors = apiFieldErrors(error);
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      toast.error('Please fix the highlighted fields.');
      return;
    }
    if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
      // Stock, availability or status changed since the form was opened.
      setErrors({ items: error.message });
      await queryClient.invalidateQueries({ queryKey: ['admin-orders', 'lookup', 'variants'] });
    }
    toast.error(error instanceof Error ? error.message : fallback);
  }

  const pending = mutation.isPending || editMutation.isPending;

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    if (pending) return;
    if (editing) {
      const requests = buildOrderEditRequests(draft, editing.initial, editing.order, zones);
      if (!requests.ok) {
        setErrors(requests.errors);
        toast.error('Please fix the highlighted fields.');
        document.getElementById('manual-order-errors')?.focus();
        return;
      }
      if (!requests.details && !requests.items) {
        toast.info('No changes to save.');
        return;
      }
      setErrors({});
      editMutation.mutate({ details: requests.details, items: requests.items });
      return;
    }
    const result = buildManualOrderPayload(draft, zones);
    if (!result.ok) {
      setErrors(result.errors);
      toast.error('Please fix the highlighted fields.');
      document.getElementById('manual-order-errors')?.focus();
      return;
    }
    if (blockedReason && role === 'owner' && !draft.blocklistOverrideReason.trim()) {
      setErrors({ blocklistOverrideReason: 'Give a reason to override the blocklist' });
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
            ? itemsLocked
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
          {/* Customer */}
          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardBody className="space-y-4">
              {!isEdit ? (
                <div className="border-ledger space-y-1.5 border-b pb-4">
                  <Label htmlFor="manual-existing-customer">Find existing customer</Label>
                  <ExistingCustomerPicker id="manual-existing-customer" onPick={pickCustomer} />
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
                      // A retyped number may be someone else: drop the picked customer's addresses.
                      setSavedAddresses([]);
                      setSavedAddressId(null);
                    }}
                    onPick={pickCustomer}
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

              {phoneValid && lookupQuery.isFetching && !lookup ? (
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
                      <FieldError
                        id="manual-override-error"
                        message={errors.blocklistOverrideReason}
                      />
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
                    <span className="text-walnut">
                      New customer: no earlier orders on this number.
                    </span>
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
                    onPick={pickCustomer}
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

          {/* Delivery */}
          <Card>
            <CardHeader>
              <CardTitle>Delivery</CardTitle>
              {headerZone ? (
                <span className="text-walnut text-sm">
                  {headerZone.name} · {formatBdt(Number(headerZone.charge))}
                </span>
              ) : null}
            </CardHeader>
            <CardBody className="space-y-4">
              {!isEdit && savedAddresses.length > 0 ? (
                <SavedAddressChooser
                  addresses={savedAddresses}
                  selectedId={savedAddressId}
                  onSelect={pickSavedAddress}
                />
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="manual-district">District</Label>
                  <Select
                    id="manual-district"
                    value={draft.deliveryDistrict}
                    onChange={(e) =>
                      update(
                        editing
                          ? {
                              deliveryDistrict: e.target.value,
                              // A new zone brings its own charge (the API re-prices it).
                              ...(itemsLocked
                                ? {}
                                : {
                                    deliveryOverride: e.target.value
                                      ? ''
                                      : editing.initial.deliveryOverride,
                                  }),
                            }
                          : { deliveryDistrict: e.target.value, deliveryCity: '' },
                      )
                    }
                    aria-invalid={
                      errors.deliveryDistrict || errors.deliveryZoneId ? true : undefined
                    }
                    aria-describedby="manual-district-error"
                  >
                    <option value="">
                      {editing
                        ? `Keep current zone${editing.order.zone ? ` (${editing.order.zone.name})` : ''}`
                        : 'Select a district'}
                    </option>
                    {BANGLADESH_DISTRICTS.map((district) => (
                      <option key={district} value={district}>
                        {district}
                      </option>
                    ))}
                  </Select>
                  <FieldError
                    id="manual-district-error"
                    message={errors.deliveryDistrict ?? errors.deliveryZoneId}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="manual-city">Area / thana</Label>
                  <AreaComboboxField
                    id="manual-city"
                    areas={upazilas}
                    disabled={!draft.deliveryDistrict && !isEdit}
                    placeholder={
                      draft.deliveryDistrict || isEdit
                        ? 'Type or pick an area'
                        : 'Pick a district first'
                    }
                    value={draft.deliveryCity}
                    onValueChange={(deliveryCity) => {
                      // In an edit, an area that moves the order to another zone (e.g. Savar is
                      // Sub Dhaka) brings that zone's charge, like a district change does.
                      const zoneMoved =
                        editing &&
                        !itemsLocked &&
                        draft.deliveryDistrict &&
                        zoneForDistrict(draft.deliveryDistrict, deliveryCity, zones)?.id !==
                          zone?.id;
                      update(zoneMoved ? { deliveryCity, deliveryOverride: '' } : { deliveryCity });
                    }}
                    aria-invalid={errors.deliveryCity ? true : undefined}
                    aria-describedby="manual-city-error"
                  />
                  <FieldError id="manual-city-error" message={errors.deliveryCity} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-address">Address</Label>
                <Textarea
                  id="manual-address"
                  rows={2}
                  maxLength={500}
                  placeholder="House, road, area, landmark"
                  value={draft.deliveryAddress}
                  onChange={(e) => update({ deliveryAddress: e.target.value })}
                  aria-invalid={errors.deliveryAddress ? true : undefined}
                  aria-describedby="manual-address-error"
                />
                <FieldError id="manual-address-error" message={errors.deliveryAddress} />
              </div>
            </CardBody>
          </Card>

          {/* Products */}
          <Card>
            <CardHeader>
              <CardTitle>Products</CardTitle>
            </CardHeader>
            <CardBody className="space-y-3">
              {itemsLocked ? (
                <p className="bg-linen text-walnut rounded-md p-3 text-sm">
                  Products and prices can only change while the order is Pending, Confirmed or
                  Processing.
                </p>
              ) : (
                <VariantPicker
                  addedIds={addedIds}
                  onAdd={addVariant}
                  invalid={Boolean(errors.items)}
                  describedBy="manual-items-error"
                />
              )}
              <FieldError id="manual-items-error" message={errors.items} />
              {draft.items.length === 0 ? (
                <p className="text-walnut border-ledger rounded-md border border-dashed p-6 text-center text-sm">
                  Search above to add products. Prices and stock come from the catalog.
                </p>
              ) : (
                <ul className="divide-ledger divide-y">
                  {draft.items.map(({ variant, quantity }) => (
                    <li
                      key={variant.variantId}
                      className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap"
                    >
                      <span className="bg-linen border-ledger flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border">
                        {variant.image ? (
                          <img src={variant.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Package className="text-muted h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1 basis-40">
                        <span className="text-espresso block font-medium">
                          {variant.productName}
                        </span>
                        <span className="text-walnut block text-xs">
                          {variant.variantLabel} · {variant.sku} · {variant.stock} in stock
                        </span>
                        <span className="text-xs tabular-nums">
                          {variant.originalUnitPrice > variant.unitPrice ? (
                            <span className="text-muted mr-1 line-through">
                              {formatBdt(variant.originalUnitPrice)}
                            </span>
                          ) : null}
                          <span className="text-espresso">{formatBdt(variant.unitPrice)} each</span>
                        </span>
                      </span>
                      {itemsLocked ? (
                        <span className="text-espresso tabular-nums">× {quantity}</span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-9 w-9 px-0"
                            disabled={quantity <= 1}
                            onClick={() => setQuantity(variant.variantId, quantity - 1)}
                            aria-label={`Decrease quantity of ${variant.productName}`}
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Input
                            type="number"
                            min={1}
                            max={Math.min(variant.stock, 50)}
                            value={quantity}
                            onChange={(e) =>
                              setQuantity(variant.variantId, Number(e.target.value) || 1)
                            }
                            aria-label={`Quantity of ${variant.productName}`}
                            className="h-9 w-14 text-center tabular-nums"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-9 w-9 px-0"
                            disabled={quantity >= Math.min(variant.stock, 50)}
                            onClick={() => setQuantity(variant.variantId, quantity + 1)}
                            aria-label={`Increase quantity of ${variant.productName}`}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </span>
                      )}
                      <span className="text-espresso w-24 text-right font-medium tabular-nums">
                        {formatBdt(variant.unitPrice * quantity)}
                      </span>
                      {itemsLocked ? null : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-9 w-9 px-0"
                          onClick={() => removeLine(variant.variantId)}
                          aria-label={`Remove ${variant.productName}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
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
                allowNow={!isEdit}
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
