'use client';

import * as React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { AdminCoupon, AdminCouponStatus } from '@ruvlora/shared';
import { Switch } from '@/components/ui/switch';
import {
  COUPON_STATUS_LABELS,
  formatCouponValidity,
  formatCouponValue,
} from '@/lib/admin-coupons-client';
import { useCan } from '@/lib/use-admin-session';
import { cn, formatBdt } from '@/lib/utils';

const STATUS_TONES: Record<AdminCouponStatus, { chip: string; dot: string }> = {
  active: { chip: 'bg-status-success-bg text-status-success-ink', dot: 'bg-status-success-ink' },
  scheduled: { chip: 'bg-status-info-bg text-status-info-ink', dot: 'bg-btn-blue' },
  expired: { chip: 'bg-status-danger-bg text-status-danger-ink', dot: 'bg-btn-red' },
  used_up: { chip: 'bg-status-warning-bg text-status-warning-ink', dot: 'bg-btn-yellow' },
  inactive: { chip: 'bg-btn-gray text-walnut', dot: 'bg-muted' },
};

/** Status chip with a dot: colour plus text, so it never relies on colour alone. */
export function CouponStatusBadge({ status }: { status: AdminCouponStatus }): React.JSX.Element {
  const tone = STATUS_TONES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        tone.chip,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} aria-hidden="true" />
      {COUPON_STATUS_LABELS[status]}
    </span>
  );
}

const iconButtonClass =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

export interface CouponsTableProps {
  items: readonly AdminCoupon[];
  onEdit: (coupon: AdminCoupon) => void;
  onDelete: (coupon: AdminCoupon) => void;
  onToggleActive: (coupon: AdminCoupon, isActive: boolean) => void;
  /** Coupons whose active switch is saving. */
  pendingIds: ReadonlySet<string>;
}

export function CouponsTable({
  items,
  onEdit,
  onDelete,
  onToggleActive,
  pendingIds,
}: CouponsTableProps): React.JSX.Element {
  const canEdit = useCan('coupons.edit');
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-ledger text-espresso border-b text-sm font-semibold">
            <th scope="col" className="py-3.5 pr-3 pl-4">
              Code
            </th>
            <th scope="col" className="px-3 py-3.5">
              Discount
            </th>
            <th scope="col" className="px-3 py-3.5 text-right">
              Min. Order
            </th>
            <th scope="col" className="px-3 py-3.5">
              Usage
            </th>
            <th scope="col" className="px-3 py-3.5">
              Validity
            </th>
            <th scope="col" className="px-3 py-3.5">
              Status
            </th>
            <th scope="col" className="px-3 py-3.5">
              Active
            </th>
            <th scope="col" className="py-3.5 pr-4 pl-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {items.map((coupon) => {
            const used = coupon.usageCount > 0;
            return (
              <tr key={coupon.id} className="hover:bg-linen/60 transition-colors duration-150">
                <td className="py-3 pr-3 pl-4">
                  {canEdit ? (
                    <button
                      type="button"
                      onClick={() => onEdit(coupon)}
                      className="text-espresso focus-visible:ring-focus-ring cursor-pointer rounded-sm font-mono font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
                    >
                      {coupon.code}
                    </button>
                  ) : (
                    <span className="text-espresso font-mono font-medium">{coupon.code}</span>
                  )}
                </td>
                <td className="px-3 py-3">
                  <span className="bg-linen text-espresso rounded-sm px-2 py-0.5 whitespace-nowrap tabular-nums">
                    {formatCouponValue(coupon)}
                  </span>
                </td>
                <td className="text-espresso px-3 py-3 text-right tabular-nums">
                  {coupon.minOrderAmount > 0 ? formatBdt(coupon.minOrderAmount) : 'None'}
                </td>
                <td className="text-espresso px-3 py-3 tabular-nums">
                  {coupon.usageCount}
                  <span className="text-muted"> / {coupon.usageLimit ?? '∞'}</span>
                </td>
                <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
                  {formatCouponValidity(coupon)}
                </td>
                <td className="px-3 py-3">
                  <CouponStatusBadge status={coupon.status} />
                </td>
                <td className="px-3 py-3">
                  <Switch
                    checked={coupon.isActive}
                    disabled={!canEdit || pendingIds.has(coupon.id)}
                    onCheckedChange={(next) => onToggleActive(coupon, next)}
                    ariaLabel={`${coupon.isActive ? 'Deactivate' : 'Activate'} ${coupon.code}`}
                  />
                </td>
                <td className="py-3 pr-4 pl-3">
                  {canEdit ? (
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => onEdit(coupon)}
                        aria-label={`Edit ${coupon.code}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={iconButtonClass}
                        disabled={used}
                        onClick={() => onDelete(coupon)}
                        aria-label={
                          used
                            ? `${coupon.code} has been used and can't be deleted; deactivate it instead`
                            : `Delete ${coupon.code}`
                        }
                        title={
                          used ? 'Used coupons can’t be deleted. Deactivate it instead.' : undefined
                        }
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
