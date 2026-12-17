'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Gift, Loader2, Mail, MessageCircle, Phone } from 'lucide-react';
import type { AdminOrderDetail } from '@ruvlora/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FraudCheckCard } from '@/components/orders/fraud-check-card';
import { OrderTimeline } from '@/components/orders/order-timeline';
import { adminOrderKeys, updateAdminOrderNotes } from '@/lib/admin-orders-client';
import { ORDER_SOURCE_LABELS, formatOrderDateTime } from '@/lib/order-list-format';
import { useCan } from '@/lib/use-admin-session';
import { cn, formatBdt } from '@/lib/utils';

/** 01XXXXXXXXX or +8801XXXXXXXXX -> 8801XXXXXXXXX for wa.me links. */
export function whatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('880') ? digits : `88${digits}`;
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-walnut shrink-0">{label}</dt>
      <dd className="text-espresso text-right break-words">{children}</dd>
    </div>
  );
}

function ItemsCard({ order }: { order: AdminOrderDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Items</CardTitle>
        <span className="text-walnut text-sm tabular-nums">
          {order.totalQuantity} {order.totalQuantity === 1 ? 'unit' : 'units'}
        </span>
      </CardHeader>
      <div>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-ledger text-espresso border-b">
              <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                Product
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Qty
              </th>
              <th scope="col" className="hidden px-3 py-2.5 text-right font-semibold sm:table-cell">
                Unit price
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold sm:px-5">
                Amount
              </th>
            </tr>
          </thead>
          <tbody className="divide-ledger divide-y">
            {order.items.map((item) => {
              const discounted =
                item.originalUnitPrice !== null && item.originalUnitPrice > item.unitPrice;
              const free = item.isGift && item.unitPrice === 0;
              const price = free ? 'Free' : formatBdt(item.unitPrice);
              return (
                <tr key={item.id}>
                  <td className="px-4 py-3 sm:px-5">
                    <p className="text-espresso flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                      {item.productName}
                      {item.isGift ? (
                        <Badge variant="confirmed">
                          <Gift className="h-3 w-3" aria-hidden="true" />
                          Gift
                        </Badge>
                      ) : null}
                    </p>
                    <p className="text-walnut text-xs">
                      {item.variantLabel} · SKU {item.sku}
                    </p>
                    <p className="text-walnut mt-0.5 text-xs tabular-nums sm:hidden">
                      {discounted ? (
                        <span className="text-muted mr-1 line-through">
                          {formatBdt(item.originalUnitPrice ?? 0)}
                        </span>
                      ) : null}
                      {free ? price : `${price} each`}
                    </p>
                  </td>
                  <td className="text-espresso px-3 py-3 text-right tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="hidden px-3 py-3 text-right tabular-nums sm:table-cell">
                    {discounted ? (
                      <span className="text-muted mr-1.5 text-xs line-through">
                        {formatBdt(item.originalUnitPrice ?? 0)}
                      </span>
                    ) : null}
                    <span className="text-espresso">{price}</span>
                  </td>
                  <td className="text-espresso px-4 py-3 text-right font-medium tabular-nums sm:px-5">
                    {free ? 'Free' : formatBdt(item.totalPrice)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <dl className="border-ledger ml-auto max-w-sm border-t px-5 pt-3 pb-2">
        <InfoRow label="Subtotal">{formatBdt(order.subtotalAmount)}</InfoRow>
        {order.discountTotal > 0 ? (
          <InfoRow label="Discount">
            <span className="text-status-success-ink">− {formatBdt(order.discountTotal)}</span>
          </InfoRow>
        ) : null}
        <InfoRow label={`Delivery (${order.shippingMethod ?? 'no zone'})`}>
          {formatBdt(order.deliveryCharge)}
        </InfoRow>
        <div className="border-ledger mt-1 flex justify-between border-t pt-2.5 text-base font-semibold">
          <dt className="text-espresso">Total</dt>
          <dd className="text-espresso tabular-nums">{formatBdt(order.totalAmount)}</dd>
        </div>
      </dl>
      <div className="ml-auto max-w-sm px-5 pb-3">
        <p className="bg-amber-wash text-amber-deep rounded-md px-3 py-2 text-sm font-medium">
          Cash on Delivery: collect {formatBdt(order.totalAmount)}
        </p>
      </div>
      {order.discountTotal > 0 ? (
        <p className="text-muted px-5 pb-3 text-xs">
          Discount includes product discounts (struck-through prices) and any coupon.
        </p>
      ) : null}
    </Card>
  );
}

function CustomerCard({ order }: { order: AdminOrderDetail }) {
  const history = order.phoneHistory;
  const previous = history.total - 1;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Customer</CardTitle>
      </CardHeader>
      <CardBody className="space-y-3">
        <p className="text-espresso font-medium">{order.customerName}</p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`tel:${order.customerPhone}`}
            className="border-strong text-espresso hover:bg-btn-gray inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm tabular-nums"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            {order.customerPhone}
          </a>
          <a
            href={`https://wa.me/${whatsappNumber(order.customerPhone)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="border-strong text-espresso hover:bg-btn-gray inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm"
            aria-label={`WhatsApp ${order.customerName} (new tab)`}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            WhatsApp
          </a>
        </div>
        {order.customerEmail ? (
          <a
            href={`mailto:${order.customerEmail}`}
            className="text-espresso hover:text-amber flex items-center gap-2 text-sm break-all"
          >
            <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
            {order.customerEmail}
          </a>
        ) : (
          <p className="text-muted text-sm">No email given</p>
        )}
        <div className="bg-linen rounded-md p-3 text-sm">
          {previous <= 0 ? (
            <p className="text-walnut">First order from this phone number.</p>
          ) : (
            <>
              <p className="text-espresso font-medium">
                {previous} earlier {previous === 1 ? 'order' : 'orders'} on this phone
              </p>
              <p className="text-walnut mt-0.5 text-xs tabular-nums">
                Delivered {history.delivered} · Returned {history.returned} · Cancelled{' '}
                {history.cancelled}
              </p>
            </>
          )}
          {history.returned + history.cancelled >= 2 ? (
            <p className="text-status-danger-ink mt-1 text-xs font-medium">
              Several returned or cancelled orders: confirm carefully before dispatch.
            </p>
          ) : null}
        </div>
      </CardBody>
    </Card>
  );
}

function DeliveryCard({ order }: { order: AdminOrderDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Delivery</CardTitle>
      </CardHeader>
      <CardBody>
        <p className="text-espresso text-sm whitespace-pre-line">{order.deliveryAddress}</p>
        <dl className="mt-2">
          <InfoRow label="Area">{order.deliveryCity}</InfoRow>
          <InfoRow label="District">{order.deliveryDistrict ?? '—'}</InfoRow>
          <InfoRow label="Shipping">
            {order.zone ? `${order.zone.name} · ${formatBdt(order.zone.charge)}` : '—'}
          </InfoRow>
        </dl>
      </CardBody>
    </Card>
  );
}

function NotesCard({ order }: { order: AdminOrderDetail }) {
  const queryClient = useQueryClient();
  const canEdit = useCan('orders.edit');
  const [adminNotes, setAdminNotes] = React.useState(order.adminNotes ?? '');
  const [courierNotes, setCourierNotes] = React.useState(order.courierNotes ?? '');

  // Pick up saved values after a refetch.
  React.useEffect(() => setAdminNotes(order.adminNotes ?? ''), [order.adminNotes]);
  React.useEffect(() => setCourierNotes(order.courierNotes ?? ''), [order.courierNotes]);

  const dirty =
    adminNotes.trim() !== (order.adminNotes ?? '') ||
    courierNotes.trim() !== (order.courierNotes ?? '');

  const mutation = useMutation({
    mutationFn: () =>
      updateAdminOrderNotes(order.id, {
        adminNotes: adminNotes.trim() || null,
        courierNotes: courierNotes.trim() || null,
      }),
    onSuccess: async () => {
      toast.success('Notes saved.');
      await queryClient.invalidateQueries({ queryKey: adminOrderKeys.detail(order.id) });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Could not save the notes.'),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes</CardTitle>
      </CardHeader>
      <CardBody className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="admin-notes">Order note (printed on the invoice)</Label>
          <Textarea
            id="admin-notes"
            rows={3}
            maxLength={500}
            value={adminNotes}
            readOnly={!canEdit}
            onChange={(e) => setAdminNotes(e.target.value)}
            placeholder="Customer note from checkout; shown to the customer on the invoice"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="courier-notes">Courier notes (internal, not printed)</Label>
          <Textarea
            id="courier-notes"
            rows={2}
            maxLength={500}
            value={courierNotes}
            readOnly={!canEdit}
            onChange={(e) => setCourierNotes(e.target.value)}
            placeholder="e.g. Call before delivery, fragile"
          />
        </div>
        {canEdit ? (
          <Button
            variant="save"
            size="md"
            disabled={!dirty || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Save notes
          </Button>
        ) : null}
      </CardBody>
    </Card>
  );
}

function OrderInfoCard({ order }: { order: AdminOrderDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Order info</CardTitle>
      </CardHeader>
      <CardBody>
        <dl>
          <InfoRow label="Placed">{formatOrderDateTime(order.createdAt)}</InfoRow>
          <InfoRow label="Payment">Cash on Delivery</InfoRow>
          <InfoRow label="Source">{ORDER_SOURCE_LABELS[order.source]}</InfoRow>
          {order.createdBy ? (
            <InfoRow label="Created by">{order.createdBy.name ?? 'Removed admin'}</InfoRow>
          ) : null}
          {order.source === 'web' ? (
            <InfoRow label="Bot check">
              <span
                className={cn(
                  order.turnstileVerified ? 'text-status-success-ink' : 'text-status-danger-ink',
                )}
              >
                {order.turnstileVerified ? 'Passed' : 'Not verified'}
              </span>
            </InfoRow>
          ) : null}
          {order.ipAddress ? <InfoRow label="IP address">{order.ipAddress}</InfoRow> : null}
          {order.cancelReason ? (
            <InfoRow label="Cancel reason">{order.cancelReason}</InfoRow>
          ) : null}
        </dl>
      </CardBody>
    </Card>
  );
}

/** Order detail body; the page adds the header and status dialog. */
export function OrderDetail({ order }: { order: AdminOrderDetail }): React.JSX.Element {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="min-w-0 space-y-5 lg:col-span-2">
        <ItemsCard order={order} />
        <Card>
          <CardHeader>
            <CardTitle>Status history</CardTitle>
          </CardHeader>
          <CardBody>
            <OrderTimeline order={order} />
          </CardBody>
        </Card>
      </div>
      <div className="min-w-0 space-y-5">
        <CustomerCard order={order} />
        <FraudCheckCard order={order} />
        <DeliveryCard order={order} />
        <NotesCard order={order} />
        <OrderInfoCard order={order} />
      </div>
    </div>
  );
}
