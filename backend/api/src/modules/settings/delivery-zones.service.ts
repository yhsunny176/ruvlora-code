import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { DeliveryZoneSchema } from '@ruvlora/shared';
import { db } from '../../database';
import { deliveryZones } from '../../database/schema';

export const CreateDeliveryZoneDtoSchema = DeliveryZoneSchema.omit({ id: true });
export type CreateDeliveryZoneDto = z.infer<typeof CreateDeliveryZoneDtoSchema>;

export const UpdateDeliveryZoneDtoSchema = CreateDeliveryZoneDtoSchema.partial();
export type UpdateDeliveryZoneDto = z.infer<typeof UpdateDeliveryZoneDtoSchema>;

@Injectable()
export class DeliveryZonesService {
  /**
   * Returns active delivery zones ordered by charge ascending.
   */
  async getActiveZones() {
    return db
      .select()
      .from(deliveryZones)
      .where(eq(deliveryZones.isActive, true))
      .orderBy(asc(deliveryZones.charge));
  }

  /**
   * Returns all delivery zones (active and inactive) for admin management.
   */
  async listAllZones() {
    return db.select().from(deliveryZones).orderBy(asc(deliveryZones.charge));
  }

  /**
   * Creates a new delivery zone.
   */
  async createZone(dto: CreateDeliveryZoneDto) {
    const [created] = await db
      .insert(deliveryZones)
      .values({
        name: dto.name,
        charge: dto.charge.toFixed(2),
        coverageAreas: dto.coverageAreas ?? null,
        estimatedDeliveryDays: dto.estimatedDeliveryDays,
        isActive: dto.isActive ?? true,
      })
      .returning();

    return created;
  }

  /**
   * Updates an existing delivery zone by ID.
   */
  async updateZone(id: string, dto: UpdateDeliveryZoneDto) {
    const updatePayload: Partial<typeof deliveryZones.$inferInsert> = {};

    if (dto.name !== undefined) updatePayload.name = dto.name;
    if (dto.charge !== undefined) updatePayload.charge = dto.charge.toFixed(2);
    if (dto.coverageAreas !== undefined) updatePayload.coverageAreas = dto.coverageAreas;
    if (dto.estimatedDeliveryDays !== undefined) {
      updatePayload.estimatedDeliveryDays = dto.estimatedDeliveryDays;
    }
    if (dto.isActive !== undefined) updatePayload.isActive = dto.isActive;

    return db.transaction(async (tx) => {
      if (dto.isActive === false) {
        // Lock the active rows so two concurrent deactivations can't both pass the check.
        const active = await tx
          .select({ id: deliveryZones.id })
          .from(deliveryZones)
          .where(eq(deliveryZones.isActive, true))
          .for('update');
        if (active.length === 1 && active[0]?.id === id) {
          throw new BadRequestException(
            'At least one delivery zone must stay active, or checkout has no delivery option.',
          );
        }
      }

      const [updated] = await tx
        .update(deliveryZones)
        .set(updatePayload)
        .where(eq(deliveryZones.id, id))
        .returning();

      if (!updated) {
        throw new NotFoundException(`Delivery zone not found: ${id}`);
      }

      return updated;
    });
  }
}
