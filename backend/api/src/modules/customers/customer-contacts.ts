import { ConflictException } from '@nestjs/common';
import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { bdPhoneSpellings, customerAddressKey, toLocalBdPhone } from '@ruvlora/shared';
import { db } from '../../database';
import {
  blockedEntities,
  customerAddresses,
  customerPhones,
  customers,
} from '../../database/schema';

/** `db` or a transaction. */
export type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * The customer who owns a number, in any spelling: their numbers first, then the legacy
 * `customers.phone` (rows the 0015 backfill could not claim).
 */
export async function findCustomerIdByPhone(ex: Executor, phone: string): Promise<string | null> {
  const local = toLocalBdPhone(phone);
  const [owned] = await ex
    .select({ customerId: customerPhones.customerId })
    .from(customerPhones)
    .where(eq(customerPhones.phone, local))
    .limit(1);
  if (owned) return owned.customerId;
  const [legacy] = await ex
    .select({ id: customers.id })
    .from(customers)
    .where(inArray(customers.phone, bdPhoneSpellings(phone)))
    .limit(1);
  return legacy?.id ?? null;
}

/** All numbers of a customer (01… form). */
export async function customerPhoneList(ex: Executor, customerId: string): Promise<string[]> {
  const rows = await ex
    .select({ phone: customerPhones.phone })
    .from(customerPhones)
    .where(eq(customerPhones.customerId, customerId));
  return rows.map((r) => r.phone);
}

/** The blocklist entry for any of the customer's numbers (the customer counts as blocked). */
export async function customerBlockEntry(
  ex: Executor,
  phones: readonly string[],
): Promise<{ reason: string | null; blockedBy: string | null } | null> {
  if (!phones.length) return null;
  const spellings = [...new Set(phones.flatMap((p) => bdPhoneSpellings(p)))];
  const [row] = await ex
    .select({ reason: blockedEntities.reason, blockedBy: blockedEntities.blockedBy })
    .from(blockedEntities)
    .where(and(eq(blockedEntities.type, 'phone'), inArray(blockedEntities.value, spellings)))
    .orderBy(desc(blockedEntities.createdAt))
    .limit(1);
  return row ?? null;
}

/**
 * Adds a number to a customer. Rejects a number another customer owns. A new primary replaces
 * the old one (and `customers.phone`). If the customer is blocked, the new number is blocked too.
 */
export async function addCustomerPhone(
  ex: Executor,
  customerId: string,
  input: { phone: string; label?: string | null; isPrimary?: boolean },
): Promise<{ id: string }> {
  const phone = toLocalBdPhone(input.phone);
  const owner = await findCustomerIdByPhone(ex, phone);
  if (owner && owner !== customerId) {
    throw new ConflictException('This number belongs to another customer. Merge them instead.');
  }
  const existing = await ex
    .select({ id: customerPhones.id, phone: customerPhones.phone })
    .from(customerPhones)
    .where(eq(customerPhones.customerId, customerId));
  const already = existing.find((p) => p.phone === phone);
  if (already) {
    if (input.isPrimary) await setPrimaryPhone(ex, customerId, already.id);
    return { id: already.id };
  }
  const makePrimary = input.isPrimary === true || existing.length === 0;
  if (makePrimary) {
    await ex
      .update(customerPhones)
      .set({ isPrimary: false })
      .where(eq(customerPhones.customerId, customerId));
  }
  const [row] = await ex
    .insert(customerPhones)
    .values({ customerId, phone, label: input.label ?? null, isPrimary: makePrimary })
    .returning({ id: customerPhones.id });
  if (makePrimary) await mirrorPrimaryPhone(ex, customerId, phone);

  const block = await customerBlockEntry(
    ex,
    existing.map((p) => p.phone),
  );
  if (block) {
    await ex
      .insert(blockedEntities)
      .values({ type: 'phone', value: phone, reason: block.reason, blockedBy: block.blockedBy })
      .onConflictDoNothing();
  }
  return { id: (row as { id: string }).id };
}

/** Makes one of the customer's numbers the primary (and `customers.phone`). */
export async function setPrimaryPhone(
  ex: Executor,
  customerId: string,
  phoneId: string,
): Promise<void> {
  const [target] = await ex
    .select({ phone: customerPhones.phone })
    .from(customerPhones)
    .where(and(eq(customerPhones.id, phoneId), eq(customerPhones.customerId, customerId)))
    .limit(1);
  if (!target) return;
  await ex
    .update(customerPhones)
    .set({ isPrimary: false })
    .where(and(eq(customerPhones.customerId, customerId), ne(customerPhones.id, phoneId)));
  await ex.update(customerPhones).set({ isPrimary: true }).where(eq(customerPhones.id, phoneId));
  await mirrorPrimaryPhone(ex, customerId, target.phone);
}

/**
 * `customers.phone` is NOT NULL + UNIQUE and still read by older code: keep it equal to the
 * primary number. Skipped if a legacy row elsewhere holds that number.
 */
async function mirrorPrimaryPhone(ex: Executor, customerId: string, phone: string): Promise<void> {
  const [clash] = await ex
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.phone, phone), ne(customers.id, customerId)))
    .limit(1);
  if (clash) return;
  await ex
    .update(customers)
    .set({ phone, updatedAt: new Date() })
    .where(eq(customers.id, customerId));
}

/** Promotes the oldest remaining number when the customer has no primary. */
export async function ensurePrimaryPhone(ex: Executor, customerId: string): Promise<void> {
  const phones = await ex
    .select({ id: customerPhones.id, isPrimary: customerPhones.isPrimary })
    .from(customerPhones)
    .where(eq(customerPhones.customerId, customerId))
    .orderBy(asc(customerPhones.createdAt));
  if (phones.length && !phones.some((p) => p.isPrimary)) {
    await setPrimaryPhone(ex, customerId, phones[0]!.id);
  }
}

/**
 * Saves a delivery address unless the same one (case, spacing, punctuation ignored) is saved;
 * then only its "last used" moves. The first address becomes the default.
 */
export async function rememberCustomerAddress(
  ex: Executor,
  customerId: string,
  input: { district?: string | null; city?: string | null; address: string; label?: string | null },
  usedAt: Date | null = new Date(),
): Promise<{ id: string }> {
  const address = input.address.trim();
  const district = input.district?.trim() || null;
  const city = input.city?.trim() || null;
  const addressKey = customerAddressKey({ district, city, address });
  const [hasDefault] = await ex
    .select({ id: customerAddresses.id })
    .from(customerAddresses)
    .where(and(eq(customerAddresses.customerId, customerId), eq(customerAddresses.isDefault, true)))
    .limit(1);
  const [row] = await ex
    .insert(customerAddresses)
    .values({
      customerId,
      label: input.label ?? null,
      district,
      city,
      address,
      addressKey,
      isDefault: !hasDefault,
      lastUsedAt: usedAt,
    })
    .onConflictDoUpdate({
      target: [customerAddresses.customerId, customerAddresses.addressKey],
      set: {
        lastUsedAt: usedAt
          ? sql`greatest(${customerAddresses.lastUsedAt}, ${usedAt.toISOString()}::timestamptz)`
          : sql`${customerAddresses.lastUsedAt}`,
        updatedAt: new Date(),
      },
    })
    .returning({ id: customerAddresses.id });
  return { id: (row as { id: string }).id };
}

/** Promotes the most recently used address when the customer has no default. */
export async function ensureDefaultAddress(ex: Executor, customerId: string): Promise<void> {
  const rows = await ex
    .select({ id: customerAddresses.id, isDefault: customerAddresses.isDefault })
    .from(customerAddresses)
    .where(eq(customerAddresses.customerId, customerId))
    .orderBy(
      sql`${customerAddresses.lastUsedAt} desc nulls last`,
      desc(customerAddresses.createdAt),
    );
  if (rows.length && !rows.some((r) => r.isDefault)) {
    await ex
      .update(customerAddresses)
      .set({ isDefault: true })
      .where(eq(customerAddresses.id, rows[0]!.id));
  }
}
