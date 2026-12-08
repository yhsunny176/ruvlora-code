import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, eq, inArray, ne, sql } from 'drizzle-orm';
import {
  customerAddressKey,
  toLocalBdPhone,
  type AdminCustomerAddressInput,
  type AdminCustomerCreate,
  type AdminCustomerDetail,
  type AdminCustomerListQuery,
  type AdminCustomerListResponse,
  type AdminCustomerPhoneInput,
  type AdminCustomerPhoneUpdate,
  type AdminCustomerStats,
  type AdminCustomerUpdate,
} from '@ruvlora/shared';
import { db } from '../../database';
import {
  blockedEntities,
  customerAddresses,
  customerPhones,
  customerProfiles,
  customers,
  orders,
} from '../../database/schema';
import {
  addCustomerPhone,
  customerBlockEntry,
  customerPhoneList,
  ensureDefaultAddress,
  ensurePrimaryPhone,
  findCustomerIdByPhone,
  rememberCustomerAddress,
  setPrimaryPhone,
  type Executor,
} from './customer-contacts';
import { BlocklistService } from './blocklist.service';
import {
  customerDetailSql,
  customerListSql,
  customerStatsSql,
  toCustomerDetail,
  toCustomerListItem,
  type CustomerDetailRawRow,
  type CustomerRawRow,
} from './customers.query';

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const direct = (error as { code?: unknown }).code;
  const cause = (error as { cause?: { code?: unknown } }).cause?.code;
  return direct === '23505' || cause === '23505';
}

const phoneTaken = () => new ConflictException('A customer with this phone number already exists.');

/**
 * Customers directory. A customer has 1+ numbers (`customer_phones`) and saved addresses
 * (`customer_addresses`). "Blocked" means their numbers are on the COD blocklist (the table
 * checkout and manual orders check); `customers.is_blocked` is not used.
 */
@Injectable()
export class CustomersService {
  constructor(private readonly blocklist: BlocklistService) {}

  async list(query: AdminCustomerListQuery): Promise<AdminCustomerListResponse> {
    const result = await db.execute<Record<string, unknown>>(customerListSql(query));
    const rows = result.rows as unknown as CustomerRawRow[];
    return {
      items: rows.map(toCustomerListItem),
      total: rows.length ? Number(rows[0]?.totalRows) : 0,
      page: query.page,
      limit: query.limit,
    };
  }

  async stats(): Promise<AdminCustomerStats> {
    const result = await db.execute<Record<string, unknown>>(customerStatsSql());
    const row = (result.rows[0] ?? {}) as Record<string, unknown>;
    return {
      total: Number(row.total ?? 0),
      repeat: Number(row.repeat ?? 0),
      risky: Number(row.risky ?? 0),
      blocked: Number(row.blocked ?? 0),
    };
  }

  async detail(id: string): Promise<AdminCustomerDetail> {
    const result = await db.execute<Record<string, unknown>>(customerDetailSql(id));
    const [row] = result.rows as unknown as CustomerDetailRawRow[];
    if (!row) throw new NotFoundException('Customer not found');
    return toCustomerDetail(row);
  }

  /** A customer added by hand (no orders yet). The number must be new in any spelling. */
  async create(input: AdminCustomerCreate): Promise<{ id: string }> {
    try {
      return await db.transaction(async (tx) => {
        if (await findCustomerIdByPhone(tx, input.phone)) throw phoneTaken();
        const [row] = await tx
          .insert(customers)
          .values({
            phone: input.phone,
            fullName: input.name,
            email: input.email,
            defaultAddress: input.address,
            defaultCity: input.city,
          })
          .returning({ id: customers.id });
        const id = (row as { id: string }).id;
        await addCustomerPhone(tx, id, { phone: input.phone, isPrimary: true });
        if (input.address) {
          await rememberCustomerAddress(
            tx,
            id,
            { district: input.district, city: input.city, address: input.address },
            null,
          );
        }
        return { id };
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw phoneTaken();
      throw error;
    }
  }

  /** Name and email. Past orders keep the name they were placed with. */
  async update(id: string, input: AdminCustomerUpdate): Promise<{ id: string }> {
    const [row] = await db
      .update(customers)
      .set({ fullName: input.name, email: input.email, updatedAt: new Date() })
      .where(eq(customers.id, id))
      .returning({ id: customers.id });
    if (!row) throw notFound();
    return { id };
  }

  /**
   * Deletes a customer who has no orders at all (Trash included; orders keep a hard reference).
   * Their numbers and addresses go with them; blocklist entries stay.
   */
  async remove(id: string): Promise<{ id: string }> {
    const [row] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.id, id))
      .limit(1);
    if (!row) throw notFound();
    const [orderCount] = await db
      .select({ count: count() })
      .from(orders)
      .where(eq(orders.customerId, id));
    const n = Number(orderCount?.count ?? 0);
    if (n > 0) {
      throw new ConflictException(
        `This customer has ${n} ${n === 1 ? 'order' : 'orders'} and can’t be deleted. Block them instead.`,
      );
    }
    await db.delete(customers).where(eq(customers.id, id));
    return { id };
  }

  // -------------------------------------------------------------------------
  // Numbers
  // -------------------------------------------------------------------------

  /** Adds a number (rejected if another customer owns it; blocked too if this customer is). */
  async addPhone(id: string, input: AdminCustomerPhoneInput): Promise<{ id: string }> {
    return db.transaction(async (tx) => {
      await lockCustomer(tx, id);
      return addCustomerPhone(tx, id, input);
    });
  }

  async updatePhone(
    id: string,
    phoneId: string,
    input: AdminCustomerPhoneUpdate,
  ): Promise<{ id: string }> {
    return db.transaction(async (tx) => {
      await lockCustomer(tx, id);
      const [row] = await tx
        .update(customerPhones)
        .set({ label: input.label })
        .where(and(eq(customerPhones.id, phoneId), eq(customerPhones.customerId, id)))
        .returning({ id: customerPhones.id });
      if (!row) throw new NotFoundException('Number not found');
      if (input.isPrimary) await setPrimaryPhone(tx, id, phoneId);
      return { id: phoneId };
    });
  }

  /**
   * Takes a number off the customer (e.g. it now belongs to someone else). The last number
   * can't go. Past orders stay with this customer; a blocklist entry for it stays.
   */
  async removePhone(id: string, phoneId: string): Promise<{ id: string }> {
    return db.transaction(async (tx) => {
      await lockCustomer(tx, id);
      const phones = await tx
        .select({ id: customerPhones.id })
        .from(customerPhones)
        .where(eq(customerPhones.customerId, id));
      if (!phones.some((p) => p.id === phoneId)) throw new NotFoundException('Number not found');
      if (phones.length === 1) {
        throw new ConflictException('A customer needs at least one number. Add another first.');
      }
      await tx.delete(customerPhones).where(eq(customerPhones.id, phoneId));
      await ensurePrimaryPhone(tx, id);
      return { id: phoneId };
    });
  }

  // -------------------------------------------------------------------------
  // Addresses
  // -------------------------------------------------------------------------

  async addAddress(id: string, input: AdminCustomerAddressInput): Promise<{ id: string }> {
    return db.transaction(async (tx) => {
      await lockCustomer(tx, id);
      const addressKey = customerAddressKey(input);
      await assertAddressFree(tx, id, addressKey, null);
      if (input.isDefault) await clearDefaultAddress(tx, id);
      const [row] = await tx
        .insert(customerAddresses)
        .values({
          customerId: id,
          label: input.label,
          district: input.district,
          city: input.city,
          address: input.address,
          addressKey,
          isDefault: input.isDefault,
        })
        .returning({ id: customerAddresses.id });
      await ensureDefaultAddress(tx, id);
      return { id: (row as { id: string }).id };
    });
  }

  /** Edits a saved address. Orders placed with it keep their own copy. */
  async updateAddress(
    id: string,
    addressId: string,
    input: AdminCustomerAddressInput,
  ): Promise<{ id: string }> {
    return db.transaction(async (tx) => {
      await lockCustomer(tx, id);
      const addressKey = customerAddressKey(input);
      await assertAddressFree(tx, id, addressKey, addressId);
      if (input.isDefault) await clearDefaultAddress(tx, id);
      const [row] = await tx
        .update(customerAddresses)
        .set({
          label: input.label,
          district: input.district,
          city: input.city,
          address: input.address,
          addressKey,
          ...(input.isDefault ? { isDefault: true } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(customerAddresses.id, addressId), eq(customerAddresses.customerId, id)))
        .returning({ id: customerAddresses.id });
      if (!row) throw new NotFoundException('Address not found');
      await ensureDefaultAddress(tx, id);
      return { id: addressId };
    });
  }

  async removeAddress(id: string, addressId: string): Promise<{ id: string }> {
    return db.transaction(async (tx) => {
      await lockCustomer(tx, id);
      const [row] = await tx
        .delete(customerAddresses)
        .where(and(eq(customerAddresses.id, addressId), eq(customerAddresses.customerId, id)))
        .returning({ id: customerAddresses.id });
      if (!row) throw new NotFoundException('Address not found');
      await ensureDefaultAddress(tx, id);
      return { id: addressId };
    });
  }

  // -------------------------------------------------------------------------
  // Block / merge
  // -------------------------------------------------------------------------

  /** Blocks every number of the customer (checkout and manual orders check the blocklist). */
  async block(
    id: string,
    reason: string,
    adminId: string,
  ): Promise<{ id: string; isBlocked: true }> {
    const phones = await this.numbersOf(id);
    let added = 0;
    for (const phone of phones) {
      try {
        await this.blocklist.create({ type: 'phone', value: phone, reason }, adminId);
        added += 1;
      } catch (error) {
        if (!(error instanceof ConflictException)) throw error; // already blocked
      }
    }
    if (!added) throw new ConflictException('This customer is already blocked.');
    return { id, isBlocked: true };
  }

  /** Unblocks every number of the customer. */
  async unblock(id: string): Promise<{ id: string; isBlocked: false }> {
    const phones = await this.numbersOf(id);
    let removed = 0;
    for (const phone of phones) removed += await this.blocklist.removePhone(phone);
    if (!removed) throw new NotFoundException('This customer is not blocked');
    return { id, isBlocked: false };
  }

  /**
   * Folds a duplicate (`sourceId`) into this customer: orders, numbers, addresses and the
   * storefront account move over, then the duplicate is deleted. If either was blocked, all
   * numbers end up blocked.
   */
  async merge(targetId: string, sourceId: string): Promise<{ id: string }> {
    if (targetId === sourceId) {
      throw new BadRequestException('Pick a different customer to merge.');
    }
    return db.transaction(async (tx) => {
      const locked = await tx
        .select()
        .from(customers)
        .where(inArray(customers.id, [targetId, sourceId]))
        .orderBy(asc(customers.id))
        .for('update');
      const target = locked.find((c) => c.id === targetId);
      const source = locked.find((c) => c.id === sourceId);
      if (!target || !source) throw notFound();

      await tx.update(orders).set({ customerId: targetId }).where(eq(orders.customerId, sourceId));
      await tx
        .update(customerPhones)
        .set({ customerId: targetId, isPrimary: false })
        .where(eq(customerPhones.customerId, sourceId));
      await tx
        .update(customerAddresses)
        .set({ customerId: targetId, isDefault: false })
        .where(
          and(
            eq(customerAddresses.customerId, sourceId),
            sql`${customerAddresses.addressKey} not in (
              select a.address_key from customer_addresses a where a.customer_id = ${targetId}
            )`,
          ),
        );
      await tx
        .update(customerProfiles)
        .set({ customerId: targetId })
        .where(eq(customerProfiles.customerId, sourceId));
      await tx.delete(customers).where(eq(customers.id, sourceId));
      await tx
        .update(customers)
        .set({
          email: target.email ?? source.email,
          authUserId: target.authUserId ?? source.authUserId,
          totalOrdersCount: target.totalOrdersCount + source.totalOrdersCount,
          totalSpent: (Number(target.totalSpent) + Number(source.totalSpent)).toFixed(2),
          updatedAt: new Date(),
        })
        .where(eq(customers.id, targetId));
      // The duplicate's legacy number (not in customer_phones) is kept as an extra number.
      const legacy = toLocalBdPhone(source.phone);
      const [claimed] = await tx
        .select({ id: customerPhones.id })
        .from(customerPhones)
        .where(eq(customerPhones.phone, legacy))
        .limit(1);
      if (!claimed) {
        await tx.insert(customerPhones).values({ customerId: targetId, phone: legacy });
      }
      await ensurePrimaryPhone(tx, targetId);
      await ensureDefaultAddress(tx, targetId);

      const phones = await customerPhoneList(tx, targetId);
      const block = await customerBlockEntry(tx, phones);
      if (block) {
        await tx
          .insert(blockedEntities)
          .values(
            phones.map((phone) => ({
              type: 'phone',
              value: phone,
              reason: block.reason,
              blockedBy: block.blockedBy,
            })),
          )
          .onConflictDoNothing();
      }
      return { id: targetId };
    });
  }

  /** The customer's numbers (01…), or the legacy `customers.phone` if none are stored. */
  private async numbersOf(id: string): Promise<string[]> {
    const [row] = await db
      .select({ phone: customers.phone })
      .from(customers)
      .where(eq(customers.id, id))
      .limit(1);
    if (!row) throw notFound();
    const phones = await customerPhoneList(db, id);
    return phones.length ? phones : [toLocalBdPhone(row.phone)];
  }
}

const notFound = () => new NotFoundException('Customer not found');

/** Row lock so concurrent edits of one customer's numbers/addresses queue up. */
async function lockCustomer(tx: Executor, id: string): Promise<void> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(eq(customers.id, id))
    .for('update');
  if (!row) throw notFound();
}

async function assertAddressFree(
  tx: Executor,
  customerId: string,
  addressKey: string,
  exceptId: string | null,
): Promise<void> {
  const [clash] = await tx
    .select({ id: customerAddresses.id })
    .from(customerAddresses)
    .where(
      and(
        eq(customerAddresses.customerId, customerId),
        eq(customerAddresses.addressKey, addressKey),
        exceptId ? ne(customerAddresses.id, exceptId) : undefined,
      ),
    )
    .limit(1);
  if (clash) throw new ConflictException('This address is already saved for the customer.');
}

async function clearDefaultAddress(tx: Executor, customerId: string): Promise<void> {
  await tx
    .update(customerAddresses)
    .set({ isDefault: false })
    .where(eq(customerAddresses.customerId, customerId));
}
