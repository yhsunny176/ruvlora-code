import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  numeric,
  integer,
  timestamp,
  index,
  uniqueIndex,
  jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { productVariants, products } from './catalog';
import { customerProfiles } from './auth';

// Customers Table
export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    authUserId: uuid('auth_user_id'),
    phone: varchar('phone', { length: 20 }).notNull().unique(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    email: varchar('email', { length: 255 }),
    defaultAddress: text('default_address'),
    defaultCity: varchar('default_city', { length: 100 }),
    isBlocked: boolean('is_blocked').default(false).notNull(),
    blockedReason: text('blocked_reason'),
    totalOrdersCount: integer('total_orders_count').default(0).notNull(),
    totalSpent: numeric('total_spent', { precision: 12, scale: 2 }).default('0.00').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_customers_phone').on(table.phone),
    index('idx_customers_auth_user_id').on(table.authUserId),
  ],
);

// Every number a customer uses (one primary). `customers.phone` mirrors the primary.
// Phones are stored in the local 01… form and belong to one customer at most.
export const customerPhones = pgTable(
  'customer_phones',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    phone: varchar('phone', { length: 20 }).notNull().unique(),
    label: varchar('label', { length: 30 }),
    isPrimary: boolean('is_primary').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_customer_phones_customer_id').on(table.customerId),
    uniqueIndex('uq_customer_phones_one_primary')
      .on(table.customerId)
      .where(sql`${table.isPrimary}`),
  ],
);

// Saved delivery addresses. Orders keep their own copy, so editing these never changes an order.
// `address_key` = normalized district|area|address, to skip near-duplicates.
export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    label: varchar('label', { length: 40 }),
    district: varchar('district', { length: 100 }),
    city: varchar('city', { length: 100 }),
    address: text('address').notNull(),
    addressKey: varchar('address_key', { length: 800 }).notNull(),
    isDefault: boolean('is_default').default(false).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_customer_addresses_customer_id').on(table.customerId),
    uniqueIndex('uq_customer_addresses_key').on(table.customerId, table.addressKey),
    uniqueIndex('uq_customer_addresses_one_default')
      .on(table.customerId)
      .where(sql`${table.isDefault}`),
  ],
);

// Storefront account address book (checkout autofill). Owned by the signed-in account, never
// matched by phone. Separate from the admin CRM's `customer_addresses`.
export const customerProfileAddresses = pgTable(
  'customer_profile_addresses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => customerProfiles.id, { onDelete: 'cascade' }),
    label: varchar('label', { length: 40 }),
    district: varchar('district', { length: 100 }).notNull(),
    city: varchar('city', { length: 100 }).notNull(),
    address: text('address').notNull(),
    isDefault: boolean('is_default').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_customer_profile_addresses_profile').on(table.profileId),
    uniqueIndex('uq_customer_profile_addresses_one_default')
      .on(table.profileId)
      .where(sql`${table.isDefault}`),
  ],
);

// Delivery Zones (Inside Dhaka = Dhaka district, Outside Dhaka = all other districts)
export const deliveryZones = pgTable('delivery_zones', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  charge: numeric('charge', { precision: 10, scale: 2 }).notNull(),
  coverageAreas: text('coverage_areas'),
  estimatedDeliveryDays: varchar('estimated_delivery_days', { length: 50 }).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Coupons
export const coupons = pgTable(
  'coupons',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 50 }).notNull().unique(),
    discountType: varchar('discount_type', { length: 20 }).notNull(), // 'percentage' | 'fixed_amount'
    discountValue: numeric('discount_value', { precision: 10, scale: 2 }).notNull(),
    minOrderAmount: numeric('min_order_amount', { precision: 10, scale: 2 })
      .default('0.00')
      .notNull(),
    maxDiscountAmount: numeric('max_discount_amount', { precision: 10, scale: 2 }),
    usageLimit: integer('usage_limit'),
    usageCount: integer('usage_count').default(0).notNull(),
    validFrom: timestamp('valid_from', { withTimezone: true }),
    validUntil: timestamp('valid_until', { withTimezone: true }),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_coupons_code').on(table.code)],
);

// Orders Table
export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderNumber: varchar('order_number', { length: 50 }).notNull().unique(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    customerName: varchar('customer_name', { length: 150 }).notNull(),
    customerPhone: varchar('customer_phone', { length: 20 }).notNull(),
    customerEmail: varchar('customer_email', { length: 255 }),
    deliveryAddress: text('delivery_address').notNull(),
    deliveryCity: varchar('delivery_city', { length: 100 }).notNull(),
    /** Null only for orders placed before the district was stored. */
    deliveryDistrict: varchar('delivery_district', { length: 100 }),
    deliveryZoneId: uuid('delivery_zone_id').references(() => deliveryZones.id),
    deliveryCharge: numeric('delivery_charge', { precision: 10, scale: 2 }).notNull(),
    subtotalAmount: numeric('subtotal_amount', { precision: 10, scale: 2 }).notNull(),
    discountAmount: numeric('discount_amount', { precision: 10, scale: 2 })
      .default('0.00')
      .notNull(),
    couponId: uuid('coupon_id').references(() => coupons.id),
    totalAmount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
    paymentMethod: varchar('payment_method', { length: 20 }).default('COD').notNull(),
    status: varchar('status', { length: 30 }).default('pending').notNull(),
    // 'web' = storefront checkout; manual orders: phone | whatsapp | facebook | instagram | walk_in | other
    source: varchar('source', { length: 20 }).default('web').notNull(),
    // Storefront account that placed the order while signed in (null for guests and manual
    // orders). Only this link lets a customer see or cancel an order: phones are unverified.
    placedByProfileId: uuid('placed_by_profile_id').references(() => customerProfiles.id, {
      onDelete: 'set null',
    }),
    // Admin who created a manual order (null for storefront orders)
    createdByAdminId: uuid('created_by_admin_id'),
    // Soft delete (Trash): set when an admin moves the order to trash; null = active
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    deletedByAdminId: uuid('deleted_by_admin_id'),
    cancelReason: text('cancel_reason'),
    adminNotes: text('admin_notes'),
    courierNotes: text('courier_notes'),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    turnstileVerified: boolean('turnstile_verified').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_orders_order_number').on(table.orderNumber),
    index('idx_orders_customer_phone').on(table.customerPhone),
    index('idx_orders_status_created').on(table.status, table.createdAt),
    index('idx_orders_deleted_at').on(table.deletedAt),
    index('idx_orders_placed_by_profile').on(table.placedByProfileId, table.createdAt),
  ],
);

// Order Items Table
export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    productName: varchar('product_name', { length: 255 }).notNull(),
    variantVolumeMl: integer('variant_volume_ml').notNull(),
    // Snapshot such as "100 ml · Tester"; null on orders placed before it was stored
    variantLabel: varchar('variant_label', { length: 60 }),
    sku: varchar('sku', { length: 100 }).notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
    // Pre-discount unit price (variant selling price); null on older orders
    originalUnitPrice: numeric('original_unit_price', { precision: 10, scale: 2 }),
    quantity: integer('quantity').notNull(),
    totalPrice: numeric('total_price', { precision: 10, scale: 2 }).notNull(),
    // Free gift added by staff: unit/total price 0, original_unit_price = its worth
    isGift: boolean('is_gift').notNull().default(false),
  },
  (table) => [
    index('idx_order_items_order_id').on(table.orderId),
    index('idx_order_items_variant_id').on(table.variantId),
  ],
);

// Order Status History (Audit Trail)
export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    fromStatus: varchar('from_status', { length: 30 }).notNull(),
    toStatus: varchar('to_status', { length: 30 }).notNull(),
    changedByAdminId: uuid('changed_by_admin_id'),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_order_history_order_id').on(table.orderId)],
);

// Courier fraud check: the customer's delivery record across couriers, one row per order
// (spec/SPEC-courier-fraud-check.md). Flag only; never changes the order.
export const orderFraudChecks = pgTable(
  'order_fraud_checks',
  {
    orderId: uuid('order_id')
      .primaryKey()
      .references(() => orders.id, { onDelete: 'cascade' }),
    // Local 01… form; a fresh `done` row for the same phone is reused for 24 h.
    phone: varchar('phone', { length: 20 }).notNull(),
    // 'pending' | 'done' | 'failed' | 'disabled'
    status: varchar('status', { length: 20 }).default('pending').notNull(),
    // 'smartpos' (varchar so later providers need no migration)
    provider: varchar('provider', { length: 30 }),
    totalParcels: integer('total_parcels').default(0).notNull(),
    delivered: integer('delivered').default(0).notNull(),
    returned: integer('returned').default(0).notNull(),
    reports: integer('reports').default(0).notNull(),
    successRate: numeric('success_rate', { precision: 5, scale: 2 }),
    // Normalized per-courier rows ({ name, total, delivered, returned }); no raw provider payload.
    couriers: jsonb('couriers')
      .$type<Array<{ name: string; total: number; delivered: number; returned: number }>>()
      .default(sql`'[]'::jsonb`)
      .notNull(),
    attempts: integer('attempts').default(0).notNull(),
    // Short failure reason; never contains the API key.
    lastError: varchar('last_error', { length: 200 }),
    checkedAt: timestamp('checked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_order_fraud_checks_phone').on(table.phone, table.checkedAt)],
);

// Inventory Logs (Ledger of Every Stock Mutation)
export const inventoryLogs = pgTable(
  'inventory_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id),
    changeType: varchar('change_type', { length: 50 }).notNull(),
    quantityChange: integer('quantity_change').notNull(),
    previousStock: integer('previous_stock').notNull(),
    newStock: integer('new_stock').notNull(),
    referenceId: uuid('reference_id'),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_inv_logs_variant_id').on(table.variantId),
    index('idx_inv_logs_created').on(table.createdAt),
  ],
);

// Wishlist: products a signed-in storefront account saved (guests keep theirs in localStorage).
export const wishlistItems = pgTable(
  'wishlist_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => customerProfiles.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_wishlist_items_profile_product').on(table.profileId, table.productId),
    index('idx_wishlist_items_product').on(table.productId),
  ],
);
