import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq } from 'drizzle-orm';
import {
  CUSTOMER_ADDRESSES_MAX,
  customerAddressKey,
  type CustomerAddress,
  type CustomerAddressInput,
} from '@ruvlora/shared';
import { db } from '../../database';
import { customerProfileAddresses, customerProfiles } from '../../database/schema';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Row = typeof customerProfileAddresses.$inferSelect;

const toDto = (r: Row): CustomerAddress => ({
  id: r.id,
  label: r.label,
  district: r.district,
  city: r.city,
  address: r.address,
  isDefault: r.isDefault,
});

const notFound = () =>
  new NotFoundException({ code: 'ADDRESS_NOT_FOUND', message: 'Address not found.' });

/**
 * Address book of a signed-in storefront account. Every write locks the account row first, so
 * two tabs can't both create the "first" (default) address or pass the limit together.
 */
@Injectable()
export class CustomerAddressesService {
  async list(profileId: string): Promise<CustomerAddress[]> {
    return (await this.rows(db, profileId)).map(toDto);
  }

  async create(profileId: string, input: CustomerAddressInput): Promise<CustomerAddress> {
    return db.transaction(async (tx) => {
      const rows = await this.lockAndLoad(tx, profileId);
      if (rows.length >= CUSTOMER_ADDRESSES_MAX) {
        throw new BadRequestException({
          code: 'ADDRESS_LIMIT',
          message: `You can save up to ${CUSTOMER_ADDRESSES_MAX} addresses. Delete one first.`,
        });
      }
      this.assertNotDuplicate(rows, input);
      const [row] = await tx
        .insert(customerProfileAddresses)
        .values({ profileId, ...input, isDefault: rows.length === 0 })
        .returning();
      return toDto(row!);
    });
  }

  async update(
    profileId: string,
    id: string,
    input: CustomerAddressInput,
  ): Promise<CustomerAddress> {
    return db.transaction(async (tx) => {
      const rows = await this.lockAndLoad(tx, profileId);
      if (!rows.some((r) => r.id === id)) throw notFound();
      this.assertNotDuplicate(
        rows.filter((r) => r.id !== id),
        input,
      );
      const [row] = await tx
        .update(customerProfileAddresses)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(customerProfileAddresses.id, id))
        .returning();
      return toDto(row!);
    });
  }

  /** Deleting the default hands it to the most recently added address left. */
  async remove(profileId: string, id: string): Promise<{ id: string }> {
    return db.transaction(async (tx) => {
      const rows = await this.lockAndLoad(tx, profileId);
      const target = rows.find((r) => r.id === id);
      if (!target) throw notFound();
      await tx.delete(customerProfileAddresses).where(eq(customerProfileAddresses.id, id));
      const next = rows
        .filter((r) => r.id !== id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      if (target.isDefault && next) {
        await tx
          .update(customerProfileAddresses)
          .set({ isDefault: true })
          .where(eq(customerProfileAddresses.id, next.id));
      }
      return { id };
    });
  }

  async setDefault(profileId: string, id: string): Promise<CustomerAddress[]> {
    return db.transaction(async (tx) => {
      const rows = await this.lockAndLoad(tx, profileId);
      if (!rows.some((r) => r.id === id)) throw notFound();
      // Clear first: the partial unique index allows one default per account.
      await tx
        .update(customerProfileAddresses)
        .set({ isDefault: false })
        .where(
          and(
            eq(customerProfileAddresses.profileId, profileId),
            eq(customerProfileAddresses.isDefault, true),
          ),
        );
      await tx
        .update(customerProfileAddresses)
        .set({ isDefault: true })
        .where(eq(customerProfileAddresses.id, id));
      return (await this.rows(tx, profileId)).map(toDto);
    });
  }

  /** After a signed-in order: save its address unless it's already saved or the book is full. */
  async rememberFromOrder(profileId: string, input: CustomerAddressInput): Promise<void> {
    await db.transaction(async (tx) => {
      const rows = await this.lockAndLoad(tx, profileId);
      const key = customerAddressKey(input);
      if (rows.length >= CUSTOMER_ADDRESSES_MAX || rows.some((r) => customerAddressKey(r) === key))
        return;
      await tx
        .insert(customerProfileAddresses)
        .values({ profileId, ...input, isDefault: rows.length === 0 });
    });
  }

  private assertNotDuplicate(rows: Row[], input: CustomerAddressInput): void {
    const key = customerAddressKey(input);
    if (rows.some((r) => customerAddressKey(r) === key)) {
      throw new ConflictException({
        code: 'ADDRESS_EXISTS',
        message: 'This address is already saved.',
      });
    }
  }

  private async lockAndLoad(tx: Tx, profileId: string): Promise<Row[]> {
    await tx
      .select({ id: customerProfiles.id })
      .from(customerProfiles)
      .where(eq(customerProfiles.id, profileId))
      .for('update');
    return this.rows(tx, profileId);
  }

  private rows(tx: Tx | typeof db, profileId: string): Promise<Row[]> {
    return tx
      .select()
      .from(customerProfileAddresses)
      .where(eq(customerProfileAddresses.profileId, profileId))
      .orderBy(desc(customerProfileAddresses.isDefault), asc(customerProfileAddresses.createdAt));
  }
}
