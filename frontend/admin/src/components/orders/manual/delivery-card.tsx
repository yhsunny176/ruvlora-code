'use client';

import * as React from 'react';
import {
  BANGLADESH_DISTRICTS,
  getUpazilasForDistrict,
  type AdminCustomerSuggestion,
  type AdminOrderDetail,
} from '@ruvlora/shared';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AreaComboboxField } from '@/components/orders/manual/area-combobox-field';
import { FieldError } from '@/components/orders/manual/field-error';
import { SavedAddressChooser } from '@/components/orders/manual/saved-address-chooser';
import type { UpdateOrderDraft } from '@/components/orders/manual/use-order-draft';
import { zoneForDistrict, type ManualOrderZone } from '@/lib/manual-order';
import type { OrderEditDraft, OrderEditFieldErrors } from '@/lib/order-edit';
import { formatBdt } from '@/lib/utils';

type SavedAddress = AdminCustomerSuggestion['addresses'][number];

export interface DeliveryCardProps {
  draft: OrderEditDraft;
  update: UpdateOrderDraft;
  errors: OrderEditFieldErrors;
  editing: { order: AdminOrderDetail; initial: OrderEditDraft } | undefined;
  /** Products, discount and charge are read-only (shipped order). */
  itemsLocked: boolean;
  zones: readonly ManualOrderZone[];
  /** Zone of the chosen district/area. */
  zone: ManualOrderZone | null;
  /** Zone shown in the header: the chosen one, else the order's current one. */
  headerZone: ManualOrderZone | null;
  savedAddresses: readonly SavedAddress[];
  savedAddressId: string | null;
  onPickSavedAddress: (saved: SavedAddress | null) => void;
}

export function DeliveryCard({
  draft,
  update,
  errors,
  editing,
  itemsLocked,
  zones,
  zone,
  headerZone,
  savedAddresses,
  savedAddressId,
  onPickSavedAddress,
}: DeliveryCardProps): React.JSX.Element {
  const isEdit = Boolean(editing);
  const upazilas = getUpazilasForDistrict(draft.deliveryDistrict);

  return (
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
            onSelect={onPickSavedAddress}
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
              aria-invalid={errors.deliveryDistrict || errors.deliveryZoneId ? true : undefined}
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
                draft.deliveryDistrict || isEdit ? 'Type or pick an area' : 'Pick a district first'
              }
              value={draft.deliveryCity}
              onValueChange={(deliveryCity) => {
                // In an edit, an area that moves the order to another zone (e.g. Savar is
                // Sub Dhaka) brings that zone's charge, like a district change does.
                const zoneMoved =
                  editing &&
                  !itemsLocked &&
                  draft.deliveryDistrict &&
                  zoneForDistrict(draft.deliveryDistrict, deliveryCity, zones)?.id !== zone?.id;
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
  );
}
