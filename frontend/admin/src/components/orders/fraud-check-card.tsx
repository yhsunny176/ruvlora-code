'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, RefreshCw } from 'lucide-react';
import type { AdminFraudCheck, AdminOrderDetail } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { FraudCheckBadge } from '@/components/orders/fraud-check-badge';
import { checkedAgo, recheckFraud } from '@/lib/admin-fraud-check-client';
import { adminOrderKeys } from '@/lib/admin-orders-client';
import { useCan } from '@/lib/use-admin-session';

const PROVIDER_LABELS: Record<string, string> = { smartpos: 'SmartPOS' };

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-linen rounded-md px-2 py-2 text-center">
      <p className="text-espresso text-lg font-semibold tabular-nums">{value}</p>
      <p className="text-walnut text-xs">{label}</p>
    </div>
  );
}

function DoneBody({ check }: { check: AdminFraudCheck }) {
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-espresso text-3xl font-semibold tabular-nums">
          {check.successRate === null ? '—' : `${Math.round(check.successRate)}%`}
          <span className="text-walnut ml-1.5 text-sm font-normal">delivered</span>
        </p>
        <FraudCheckBadge check={check} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Delivered" value={check.delivered} />
        <Stat label="Returned" value={check.returned} />
        <Stat label="Total" value={check.totalParcels} />
      </div>
      {check.reports > 0 ? (
        <p className="bg-status-danger-bg text-status-danger-ink rounded-md px-3 py-2 text-sm font-medium">
          {check.reports} fraud {check.reports === 1 ? 'report' : 'reports'} from other merchants
        </p>
      ) : null}
      {check.couriers && check.couriers.length > 0 ? (
        // The card is narrow beside the order at 1024px: the table scrolls inside it.
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Parcels by courier</caption>
            <thead>
              <tr className="border-ledger text-espresso border-b">
                <th scope="col" className="py-2 font-semibold">
                  Courier
                </th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">
                  Total
                </th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">
                  Delivered
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Returned
                </th>
              </tr>
            </thead>
            <tbody className="divide-ledger divide-y">
              {check.couriers.map((c) => (
                <tr key={c.name}>
                  <td className="text-espresso py-2 break-words">{c.name}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{c.total}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{c.delivered}</td>
                  <td className="py-2 text-right tabular-nums">{c.returned}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : check.totalParcels === 0 ? (
        <p className="text-walnut text-sm">No parcels found for this phone number.</p>
      ) : null}
    </>
  );
}

/** One check in any state; shared by the order card and the Fraud Checker page. */
export function FraudCheckResult({ check }: { check: AdminFraudCheck }): React.JSX.Element {
  return (
    <>
      {check.status === 'disabled' ? (
        <p className="text-walnut text-sm">
          Courier check is off: no SmartPOS API key is set on the server.
        </p>
      ) : check.status === 'pending' ? (
        <p className="text-walnut text-sm">Checking the courier history…</p>
      ) : check.status === 'failed' ? (
        <p className="bg-status-warning-bg text-status-warning-ink rounded-md px-3 py-2 text-sm">
          Check failed{check.error ? `: ${check.error}` : '.'}
        </p>
      ) : (
        <DoneBody check={check} />
      )}
      {check.checkedAt && check.status !== 'pending' ? (
        <p className="text-muted text-xs">
          Checked {checkedAgo(check.checkedAt)}
          {check.provider ? ` via ${PROVIDER_LABELS[check.provider] ?? check.provider}` : ''}
        </p>
      ) : null}
    </>
  );
}

/** Courier delivery history for the order's phone number, with a manual "Check again". */
export function FraudCheckCard({ order }: { order: AdminOrderDetail }): React.JSX.Element {
  const queryClient = useQueryClient();
  const check = order.fraudCheck ?? null;

  const mutation = useMutation({
    mutationFn: () => recheckFraud(order.id),
    onSuccess: async (fresh) => {
      queryClient.setQueryData<AdminOrderDetail>(adminOrderKeys.detail(order.id), (old) =>
        old ? { ...old, fraudCheck: fresh } : old,
      );
      await queryClient.invalidateQueries({ queryKey: [...adminOrderKeys.all, 'list'] });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Could not run the courier check.'),
  });

  const running = mutation.isPending || check?.status === 'pending';
  const disabled = check?.status === 'disabled';
  const canRecheck = useCan('fraudCheck.order');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Courier history</CardTitle>
        {disabled || !canRecheck ? null : (
          <Button variant="outline" size="sm" disabled={running} onClick={() => mutation.mutate()}>
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            {check ? 'Check again' : 'Check now'}
          </Button>
        )}
      </CardHeader>
      <CardBody className="space-y-3" aria-live="polite">
        {!check ? (
          <p className="text-walnut text-sm">This order has not been checked yet.</p>
        ) : mutation.isPending ? (
          <p className="text-walnut text-sm">Checking the courier history…</p>
        ) : (
          <FraudCheckResult check={check} />
        )}
      </CardBody>
    </Card>
  );
}
