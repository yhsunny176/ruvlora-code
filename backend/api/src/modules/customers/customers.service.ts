import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { count, eq, inArray } from 'drizzle-orm';
import {
  bdPhoneSpellings,
  toLocalBdPhone,
  type AdminBlockedEntity,
  type AdminCustomerCreate,
  type AdminCustomerDetail,
  type AdminCustomerListQuery,
  type AdminCustomerListResponse,
  type AdminCustomerStats,
} from '@ruvlora/shared';
import { db } from '../../database';
import { customers, orders } from '../../database/schema';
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
 * Customers directory. "Blocked" means the phone is on the COD blocklist (the table checkout
 * and manual orders check); `customers.is_blocked` is not used.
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

  /** A customer added by hand (no orders yet). The phone must be new in any spelling. */
  async create(input: AdminCustomerCreate): Promise<{ id: string }> {
    const [existing] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(inArray(customers.phone, bdPhoneSpellings(input.phone)))
      .limit(1);
    if (existing) throw phoneTaken();
    try {
      const [row] = await db
        .insert(customers)
        .values({
          phone: input.phone,
          fullName: input.name,
          email: input.email,
          defaultAddress: input.address,
          defaultCity: input.city,
        })
        .returning({ id: customers.id });
      return { id: (row as { id: string }).id };
    } catch (error) {
      if (isUniqueViolation(error)) throw phoneTaken();
      throw error;
    }
  }

  /**
   * Deletes a customer who has no orders at all (Trash included; orders keep a hard reference).
   * A blocklist entry for the phone stays.
   */
  async remove(id: string): Promise<{ id: string }> {
    const [row] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.id, id))
      .limit(1);
    if (!row) throw new NotFoundException('Customer not found');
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

  async block(id: string, reason: string, adminId: string): Promise<AdminBlockedEntity> {
    const phone = await this.phoneOf(id);
    return this.blocklist.create({ type: 'phone', value: toLocalBdPhone(phone), reason }, adminId);
  }

  async unblock(id: string): Promise<{ id: string; isBlocked: false }> {
    const phone = await this.phoneOf(id);
    const removed = await this.blocklist.removePhone(phone);
    if (!removed) throw new NotFoundException('This customer is not blocked');
    return { id, isBlocked: false };
  }

  private async phoneOf(id: string): Promise<string> {
    const [row] = await db
      .select({ phone: customers.phone })
      .from(customers)
      .where(eq(customers.id, id))
      .limit(1);
    if (!row) throw new NotFoundException('Customer not found');
    return row.phone;
  }
}
