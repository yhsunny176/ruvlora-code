'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2, Pencil, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useCan } from '@/lib/use-admin-session';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  adminSettingsKeys,
  fetchDeliveryZones,
  updateDeliveryZone,
  zoneFormToInput,
  zoneToForm,
  type AdminDeliveryZone,
  type DeliveryZonePatch,
  type ZoneFormField,
  type ZoneFormValues,
} from '@/lib/admin-settings-client';
import { formatBdt } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function useZoneMutation(onSaved?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: DeliveryZonePatch }) =>
      updateDeliveryZone(id, patch),
    onSuccess: async (saved) => {
      toast.success(`${saved.name} saved.`);
      await queryClient.invalidateQueries({ queryKey: adminSettingsKeys.deliveryZones });
      onSaved?.();
    },
  });
}

function ZoneEditDialog({
  zone,
  onClose,
}: {
  zone: AdminDeliveryZone;
  onClose: () => void;
}): React.JSX.Element {
  const formId = React.useId();
  const [values, setValues] = React.useState<ZoneFormValues>(() => zoneToForm(zone));
  const [errors, setErrors] = React.useState<Partial<Record<ZoneFormField, string>>>({});
  const mutation = useZoneMutation(onClose);

  const set = (field: ZoneFormField, value: string): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = zoneFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate({ id: zone.id, patch: result.input });
  };

  const inputProps = (name: ZoneFormField) => ({
    id: `${formId}-${name}`,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(name, e.target.value),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${formId}-${name}-error` : undefined,
  });

  const field = (
    name: ZoneFormField,
    label: string,
    input: React.ReactNode,
    hint?: string,
  ): React.JSX.Element => (
    <div className="space-y-1.5">
      <Label htmlFor={`${formId}-${name}`} required={name !== 'coverageAreas'}>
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

  return (
    <Modal
      title={`Edit ${zone.name}`}
      description="Changes apply to new orders at checkout."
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
            Save Changes
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-4">
        {mutation.isError ? (
          <p
            role="alert"
            className="bg-status-danger-bg text-status-danger-ink rounded-md px-3 py-2 text-sm"
          >
            {errorMessage(mutation.error, 'Couldn’t save the zone.')}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {field(
            'charge',
            'Delivery charge (৳)',
            <Input {...inputProps('charge')} type="number" inputMode="decimal" min={0} step="1" />,
          )}
          {field(
            'estimatedDeliveryDays',
            'Delivery time',
            <Input {...inputProps('estimatedDeliveryDays')} placeholder="1-2 Days" />,
          )}
          <div className="sm:col-span-2">
            {field(
              'coverageAreas',
              'Coverage',
              <Textarea rows={3} {...inputProps('coverageAreas')} />,
              'Shown to shoppers. Which addresses fall in this zone is fixed by district.',
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}

/** The three delivery tiers: charge, coverage, delivery time and active switch. */
export function DeliveryZonesTab(): React.JSX.Element {
  const [editing, setEditing] = React.useState<AdminDeliveryZone | null>(null);
  const query = useQuery({
    queryKey: adminSettingsKeys.deliveryZones,
    queryFn: fetchDeliveryZones,
  });
  const toggle = useZoneMutation();
  const canEdit = useCan('deliveryZones.edit');

  const onToggle = (zone: AdminDeliveryZone, isActive: boolean): void => {
    toggle.mutate(
      { id: zone.id, patch: { isActive } },
      { onError: (error) => toast.error(errorMessage(error, 'Couldn’t update the zone.')) },
    );
  };

  if (query.isPending) {
    return (
      <p className="text-walnut flex items-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading delivery zones…
      </p>
    );
  }

  if (query.isError) {
    return (
      <div className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
        <AlertCircle className="h-4 w-4" aria-hidden="true" />
        Couldn’t load the delivery zones.
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Delivery zones</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-ledger text-espresso border-b text-sm font-semibold">
                  <th scope="col" className="px-4 py-3.5">
                    Zone
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    Charge
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    Coverage
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    Delivery time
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
                {query.data.map((zone) => (
                  <tr key={zone.id} className="hover:bg-linen/60 transition-colors duration-150">
                    <td className="text-espresso px-4 py-3 font-medium whitespace-nowrap">
                      {zone.name}
                    </td>
                    <td className="text-espresso px-3 py-3 tabular-nums">
                      {formatBdt(zone.charge)}
                    </td>
                    <td className="text-walnut max-w-xs px-3 py-3 text-xs">
                      {zone.coverageAreas || <span className="text-muted">—</span>}
                    </td>
                    <td className="text-walnut px-3 py-3 whitespace-nowrap">
                      {zone.estimatedDeliveryDays}
                    </td>
                    <td className="px-3 py-3">
                      <Switch
                        checked={zone.isActive}
                        disabled={
                          !canEdit || (toggle.isPending && toggle.variables?.id === zone.id)
                        }
                        onCheckedChange={(next) => onToggle(zone, next)}
                        ariaLabel={`${zone.isActive ? 'Deactivate' : 'Activate'} ${zone.name}`}
                      />
                    </td>
                    <td className="py-3 pr-4 pl-3 text-right">
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => setEditing(zone)}
                          aria-label={`Edit ${zone.name}`}
                          className="text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>
      {editing ? <ZoneEditDialog zone={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
