'use client';

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { Loader2, Search } from 'lucide-react';
import { FraudCheckLookupSchema } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CourierCheckSettings } from '@/components/customers/courier-check-settings';
import { FraudCheckResult } from '@/components/orders/fraud-check-card';
import { lookupFraud } from '@/lib/admin-fraud-check-client';
import { useCan } from '@/lib/use-admin-session';

/** Courier delivery history for any phone number, without an order. */
export default function FraudCheckerPage(): React.JSX.Element {
  const [phone, setPhone] = React.useState('');
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const mutation = useMutation({ mutationFn: lookupFraud });
  const canSeeSettings = useCan('fraudCheck.settingsView');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = FraudCheckLookupSchema.safeParse({ phone });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Enter a valid phone number');
      return;
    }
    setFieldError(null);
    mutation.mutate(parsed.data.phone);
  };

  const checkedPhone = mutation.variables;

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div>
        <h1 className="text-espresso text-2xl font-bold tracking-tight">Fraud Checker</h1>
        <p className="text-walnut mt-1 text-sm">
          See a customer’s delivered and returned parcels across Bangladeshi couriers before you
          confirm an order.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="min-w-0 lg:self-start">
          <CardHeader>
            <CardTitle>Check a number</CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={submit} noValidate className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="fraud-phone">Phone number</Label>
                <Input
                  id="fraud-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="01XXXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-invalid={fieldError ? true : undefined}
                  aria-describedby={fieldError ? 'fraud-phone-error' : 'fraud-phone-hint'}
                />
                {fieldError ? (
                  <p id="fraud-phone-error" className="text-status-danger-ink text-xs">
                    {fieldError}
                  </p>
                ) : (
                  <p id="fraud-phone-hint" className="text-muted text-xs">
                    Each new number uses one of today’s SmartPOS checks. A number checked on an
                    order in the last 24 hours is free.
                  </p>
                )}
              </div>
              <Button type="submit" variant="save" size="md" disabled={mutation.isPending}>
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                Check
              </Button>
            </form>
          </CardBody>
        </Card>

        <Card className="min-w-0 lg:col-span-2 lg:row-span-2 lg:self-start">
          <CardHeader>
            <CardTitle>Courier history</CardTitle>
            {checkedPhone && !mutation.isIdle ? (
              <span className="text-walnut text-sm tabular-nums">{checkedPhone}</span>
            ) : null}
          </CardHeader>
          <CardBody className="space-y-3" aria-live="polite">
            {mutation.isPending ? (
              <p className="text-walnut text-sm">Checking the courier history…</p>
            ) : mutation.isError ? (
              <p className="bg-status-danger-bg text-status-danger-ink rounded-md px-3 py-2 text-sm">
                {mutation.error instanceof Error && mutation.error.message
                  ? mutation.error.message
                  : 'Could not run the courier check.'}
              </p>
            ) : mutation.data ? (
              <FraudCheckResult check={mutation.data} />
            ) : (
              <p className="text-walnut text-sm">Enter a phone number to see its history.</p>
            )}
          </CardBody>
        </Card>

        {canSeeSettings && (
          <div className="min-w-0 lg:self-start">
            <CourierCheckSettings />
          </div>
        )}
      </div>
    </div>
  );
}
