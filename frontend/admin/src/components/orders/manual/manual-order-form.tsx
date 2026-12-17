'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Loader2 } from 'lucide-react';
import {
  BangladeshPhoneRegex,
  toLocalBdPhone,
  type AdminCustomerSuggestion,
  type AdminOrderDetail,
} from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { CustomerCard } from '@/components/orders/manual/customer-card';
import { DeliveryCard } from '@/components/orders/manual/delivery-card';
import { OrderDetailsCard } from '@/components/orders/manual/order-details-card';
import { ProductsCard } from '@/components/orders/manual/products-card';
import { useOrderDraft } from '@/components/orders/manual/use-order-draft';
import { OrderSummaryPanel } from '@/components/orders/manual/order-summary-panel';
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
import {
  ITEM_EDITABLE_STATUSES,
  buildOrderEditRequests,
  sendOrderEdit,
  type OrderEditDraft,
} from '@/lib/order-edit';
import { toDateTimeLocal } from '@/lib/order-date';
import { ApiError } from '@/lib/query-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { formatBdt } from '@/lib/utils';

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

          <ProductsCard
            items={draft.items}
            update={update}
            error={errors.items}
            locked={itemsLocked}
            heldItems={editing?.order.items}
          />
          <OrderDetailsCard
            draft={draft}
            update={update}
            error={errors.orderDate}
            isEdit={isEdit}
            initialOrderDate={editing?.initial.orderDate}
          />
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
