'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import type { FraudCheckSettings, FraudCheckSettingsView } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  fraudCheckSettingsKey,
  getFraudCheckSettings,
  parseSettingsForm,
  saveFraudCheckSettings,
  type SettingsForm,
} from '@/lib/admin-fraud-check-client';
import { adminOrderKeys } from '@/lib/admin-orders-client';
import { useAdminSession } from '@/lib/use-admin-session';

const FIELDS: {
  key: keyof SettingsForm;
  label: string;
  hint: string;
  suffix: string;
  max: number;
}[] = [
  {
    key: 'safeFrom',
    label: 'Safe from',
    hint: 'Delivery rate from which a customer is Safe.',
    suffix: '%',
    max: 100,
  },
  {
    key: 'highBelow',
    label: 'High risk below',
    hint: 'Delivery rate below which a customer is High risk.',
    suffix: '%',
    max: 99,
  },
  {
    key: 'minParcels',
    label: 'Minimum parcels',
    hint: 'Fewer finished parcels than this is New.',
    suffix: 'parcels',
    max: 20,
  },
];

const toForm = (s: FraudCheckSettings): SettingsForm => ({
  safeFrom: String(s.safeFrom),
  highBelow: String(s.highBelow),
  minParcels: String(s.minParcels),
});

function SettingsBody({ view, canEdit }: { view: FraudCheckSettingsView; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<SettingsForm>(() => toForm(view.settings));
  const [errors, setErrors] = React.useState<Partial<SettingsForm>>({});

  const mutation = useMutation({
    mutationFn: saveFraudCheckSettings,
    onSuccess: async (settings) => {
      queryClient.setQueryData<FraudCheckSettingsView>(fraudCheckSettingsKey, {
        ...view,
        settings,
      });
      // Stored checks are labeled on read, so the order lists only need a refetch.
      await queryClient.invalidateQueries({ queryKey: adminOrderKeys.all });
      toast.success('Courier check settings saved');
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Could not save the settings.'),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseSettingsForm(form);
    if (!parsed.ok) return setErrors(parsed.errors);
    setErrors({});
    mutation.mutate(parsed.settings);
  };

  const { quota } = view;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="bg-linen rounded-md px-3 py-2">
          <dt className="text-walnut text-xs">SmartPOS key</dt>
          <dd
            className={
              view.configured.smartpos
                ? 'text-status-success-ink font-medium'
                : 'text-status-danger-ink font-medium'
            }
          >
            {view.configured.smartpos ? 'Configured' : 'Missing'}
          </dd>
        </div>
        <div className="bg-linen rounded-md px-3 py-2">
          <dt className="text-walnut text-xs">
            Checks left{quota?.period === 'day' ? ' today' : quota?.period ? ' this month' : ''}
          </dt>
          <dd className="text-espresso font-medium tabular-nums">
            {quota ? `${quota.remaining} of ${quota.total}` : 'Unknown'}
          </dd>
        </div>
      </dl>

      <fieldset disabled={!canEdit || mutation.isPending} className="space-y-3">
        <legend className="sr-only">Risk thresholds</legend>
        {FIELDS.map(({ key, label, hint, suffix, max }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`fc-${key}`}>{label}</Label>
            <div className="flex items-center gap-2">
              <Input
                id={`fc-${key}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={max}
                step={1}
                className="w-24"
                value={form[key]}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                aria-invalid={errors[key] ? true : undefined}
                aria-describedby={`fc-${key}-${errors[key] ? 'error' : 'hint'}`}
              />
              <span className="text-walnut text-sm">{suffix}</span>
            </div>
            {errors[key] ? (
              <p id={`fc-${key}-error`} className="text-status-danger-ink text-xs">
                {errors[key]}
              </p>
            ) : (
              <p id={`fc-${key}-hint`} className="text-muted text-xs">
                {hint}
              </p>
            )}
          </div>
        ))}
      </fieldset>

      {canEdit ? (
        <Button type="submit" variant="save" size="md" disabled={mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          Save
        </Button>
      ) : (
        <p className="text-muted text-xs">Only the owner can change these settings.</p>
      )}
    </form>
  );
}

/** Courier check thresholds (owner edits, manager views), key status and quota. Moves to Settings in 5.6c. */
export function CourierCheckSettings(): React.JSX.Element {
  const { role } = useAdminSession();
  const query = useQuery({ queryKey: fraudCheckSettingsKey, queryFn: getFraudCheckSettings });

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Courier check settings</CardTitle>
      </CardHeader>
      <CardBody>
        {query.data ? (
          <SettingsBody
            key={JSON.stringify(query.data.settings)}
            view={query.data}
            canEdit={role === 'owner'}
          />
        ) : query.isError ? (
          <p className="bg-status-danger-bg text-status-danger-ink rounded-md px-3 py-2 text-sm">
            {query.error instanceof Error ? query.error.message : 'Could not load the settings.'}
          </p>
        ) : (
          <p className="text-walnut text-sm">Loading settings…</p>
        )}
      </CardBody>
    </Card>
  );
}
