'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminCoupon } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  adminCouponKeys,
  couponFormToInput,
  couponToForm,
  createAdminCoupon,
  emptyCouponForm,
  updateAdminCoupon,
  type CouponFormField,
  type CouponFormValues,
} from '@/lib/admin-coupons-client';

export interface CouponFormDialogProps {
  /** Coupon being edited; omit to create one. */
  coupon?: AdminCoupon | undefined;
  onClose: () => void;
}

const errorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Couldn’t save the coupon.';

export function CouponFormDialog({ coupon, onClose }: CouponFormDialogProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<CouponFormValues>(() =>
    coupon ? couponToForm(coupon) : emptyCouponForm(),
  );
  const [errors, setErrors] = React.useState<Partial<Record<CouponFormField, string>>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof createAdminCoupon>[0]) =>
      coupon ? updateAdminCoupon(coupon.id, input) : createAdminCoupon(input),
    onSuccess: async (saved) => {
      toast.success(coupon ? `Coupon ${saved.code} updated.` : `Coupon ${saved.code} created.`);
      await queryClient.invalidateQueries({ queryKey: adminCouponKeys.all });
      onClose();
    },
    onError: (error) => setServerError(errorMessage(error)),
  });

  const set = <K extends CouponFormField>(field: K, value: CouponFormValues[K]): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError(null);
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = couponFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(result.input);
  };

  const isPercentage = values.discountType === 'percentage';

  const field = (
    name: CouponFormField,
    label: string,
    input: React.ReactNode,
    hint?: string,
    required?: boolean,
  ): React.JSX.Element => (
    <div className="space-y-1.5">
      <Label htmlFor={`${formId}-${name}`} required={required}>
        {label}
      </Label>
      {input}
      {errors[name] ? (
        <p id={`${formId}-${name}-error`} className="text-status-danger-ink text-xs">
          {errors[name]}
        </p>
      ) : hint ? (
        <p className="text-muted text-xs">{hint}</p>
      ) : null}
    </div>
  );

  const inputProps = (name: CouponFormField) => ({
    id: `${formId}-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${formId}-${name}-error` : undefined,
  });

  return (
    <Modal
      title={coupon ? `Edit ${coupon.code}` : 'Add Coupon'}
      description={
        coupon
          ? `Used ${coupon.usageCount} ${coupon.usageCount === 1 ? 'time' : 'times'}`
          : 'Customers type the code at checkout.'
      }
      onClose={onClose}
      locked={mutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="save" type="submit" form={formId} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {coupon ? 'Save Changes' : 'Create Coupon'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-4">
        {serverError ? (
          <p
            role="alert"
            className="bg-status-danger-bg text-status-danger-ink rounded-md px-3 py-2 text-sm"
          >
            {serverError}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          {field(
            'code',
            'Code',
            <Input
              {...inputProps('code')}
              value={values.code}
              onChange={(e) => set('code', e.target.value.toUpperCase())}
              placeholder="EID10"
              autoComplete="off"
              className="font-mono uppercase"
            />,
            'Letters, numbers, - or _',
            true,
          )}
          {field(
            'discountType',
            'Type',
            <Select
              {...inputProps('discountType')}
              value={values.discountType}
              onChange={(e) =>
                set(
                  'discountType',
                  e.target.value === 'fixed_amount' ? 'fixed_amount' : 'percentage',
                )
              }
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed_amount">Fixed amount (৳)</option>
            </Select>,
          )}
          {field(
            'discountValue',
            isPercentage ? 'Discount (%)' : 'Discount (৳)',
            <Input
              {...inputProps('discountValue')}
              inputMode="decimal"
              value={values.discountValue}
              onChange={(e) => set('discountValue', e.target.value)}
              placeholder={isPercentage ? '10' : '200'}
            />,
            undefined,
            true,
          )}
          {isPercentage
            ? field(
                'maxDiscountAmount',
                'Max. discount (৳)',
                <Input
                  {...inputProps('maxDiscountAmount')}
                  inputMode="decimal"
                  value={values.maxDiscountAmount}
                  onChange={(e) => set('maxDiscountAmount', e.target.value)}
                  placeholder="No cap"
                />,
                'Leave empty for no cap',
              )
            : null}
          {field(
            'minOrderAmount',
            'Min. order subtotal (৳)',
            <Input
              {...inputProps('minOrderAmount')}
              inputMode="decimal"
              value={values.minOrderAmount}
              onChange={(e) => set('minOrderAmount', e.target.value)}
              placeholder="No minimum"
            />,
          )}
          {field(
            'usageLimit',
            'Usage limit',
            <Input
              {...inputProps('usageLimit')}
              inputMode="numeric"
              value={values.usageLimit}
              onChange={(e) => set('usageLimit', e.target.value)}
              placeholder="Unlimited"
            />,
            'Total uses across all customers',
          )}
          {field(
            'validFrom',
            'Starts',
            <Input
              {...inputProps('validFrom')}
              type="date"
              value={values.validFrom}
              max={values.validUntil || undefined}
              onChange={(e) => set('validFrom', e.target.value)}
            />,
            'Empty = starts now',
          )}
          {field(
            'validUntil',
            'Ends',
            <Input
              {...inputProps('validUntil')}
              type="date"
              value={values.validUntil}
              min={values.validFrom || undefined}
              onChange={(e) => set('validUntil', e.target.value)}
            />,
            'Last day it works (Bangladesh time). Empty = no end',
          )}
        </div>

        <Switch
          checked={values.isActive}
          onCheckedChange={(next) => set('isActive', next)}
          label="Active"
          description="Inactive coupons are refused at checkout."
          className="border-ledger rounded-md border p-3"
        />
      </form>
    </Modal>
  );
}
