import { Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  toLocalBdPhone,
  type AdminBlockedEntity,
  type AdminCustomerDetail,
  type AdminCustomerListQuery,
  type AdminCustomerListResponse,
  type AdminCustomerStats,
} from '@ruvlora/shared';
import { db } from '../../database';
import { customers } from '../../database/schema';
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
