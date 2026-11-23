import {
  Injectable,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { eq, and, sql, inArray } from 'drizzle-orm';
import { db } from '../../database';
import {
  orders,
  orderItems,
  inventoryLogs,
  productVariants,
  products,
  customers,
  deliveryZones,
  coupons,
} from '../../database/schema';
import type { CreateOrderDto } from '@ruvlora/shared';

@Injectable()
export class OrdersRepository {
  private readonly logger = new Logger(OrdersRepository.name);

  async createAtomicOrder(dto: CreateOrderDto, clientIp: string, userAgent?: string) {
    return db.transaction(async (tx) => {
      // 1. Lock Variant Rows (SELECT ... FOR UPDATE) to prevent concurrency oversell
      const variantIds = dto.items.map((i) => i.variantId);

      const lockedVariants = await tx
        .select({
          id: productVariants.id,
          productId: productVariants.productId,
          sku: productVariants.sku,
          volumeMl: productVariants.volumeMl,
          price: productVariants.price,
          stockQuantity: productVariants.stockQuantity,
          isActive: productVariants.isActive,
          productName: products.name,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(
          and(
            inArray(productVariants.id, variantIds),
            eq(productVariants.isActive, true),
          ),
        )
        .for('update');

      if (lockedVariants.length !== variantIds.length) {
        throw new NotFoundException('One or more selected fragrance variants are no longer available');
      }

      const variantMap = new Map(lockedVariants.map((v) => [v.id, v]));

      // 2. Validate Stock and Calculate Subtotal using DB prices (no client tampering)
      let subtotalAmount = 0;
      const orderItemsToInsert: Array<{
        variantId: string;
        productName: string;
        variantVolumeMl: number;
        sku: string;
        unitPrice: string;
        quantity: number;
        totalPrice: string;
      }> = [];

      for (const item of dto.items) {
        const variant = variantMap.get(item.variantId);
        if (!variant) {
          throw new NotFoundException(`Variant not found: ${item.variantId}`);
        }

        if (variant.stockQuantity < item.quantity) {
          throw new ConflictException(
            `Insufficient stock for "${variant.productName}" (${variant.volumeMl}ml). Only ${variant.stockQuantity} remaining.`,
          );
        }

        const unitPriceNum = Number(variant.price);
        const itemTotal = unitPriceNum * item.quantity;
        subtotalAmount += itemTotal;

        orderItemsToInsert.push({
          variantId: variant.id,
          productName: variant.productName,
          variantVolumeMl: variant.volumeMl,
          sku: variant.sku,
          unitPrice: variant.price,
          quantity: item.quantity,
          totalPrice: itemTotal.toFixed(2),
        });
      }

      // 3. Validate Delivery Zone
      const [zone] = await tx
        .select()
        .from(deliveryZones)
        .where(and(eq(deliveryZones.id, dto.deliveryZoneId), eq(deliveryZones.isActive, true)))
        .limit(1);

      if (!zone) {
        throw new NotFoundException('Selected delivery zone is invalid or inactive');
      }

      const deliveryCharge = Number(zone.charge);

      // 4. Coupon Validation (if provided)
      let discountAmount = 0;
      let appliedCouponId: string | null = null;

      if (dto.couponCode) {
        const [coupon] = await tx
          .select()
          .from(coupons)
          .where(and(eq(coupons.code, dto.couponCode), eq(coupons.isActive, true)))
          .limit(1);

        if (coupon) {
          const minSpend = Number(coupon.minOrderAmount);
          if (subtotalAmount >= minSpend) {
            appliedCouponId = coupon.id;
            const discountVal = Number(coupon.discountValue);
            if (coupon.discountType === 'percentage') {
              let calculated = (subtotalAmount * discountVal) / 100;
              if (coupon.maxDiscountAmount) {
                calculated = Math.min(calculated, Number(coupon.maxDiscountAmount));
              }
              discountAmount = calculated;
            } else {
              discountAmount = discountVal;
            }

            // Increment coupon usage
            await tx
              .update(coupons)
              .set({ usageCount: sql`${coupons.usageCount} + 1` })
              .where(eq(coupons.id, coupon.id));
          }
        }
      }

      const totalAmount = Math.max(0, subtotalAmount - discountAmount + deliveryCharge);

      // 5. Upsert Customer Record
      let [customer] = await tx
        .select()
        .from(customers)
        .where(eq(customers.phone, dto.customerPhone))
        .limit(1);

      if (!customer) {
        const [newCustomer] = await tx
          .insert(customers)
          .values({
            phone: dto.customerPhone,
            fullName: dto.customerName,
            email: dto.customerEmail,
            defaultAddress: dto.deliveryAddress,
            defaultCity: dto.deliveryCity,
            totalOrdersCount: 1,
            totalSpent: totalAmount.toFixed(2),
          })
          .returning();
        customer = newCustomer;
      } else {
        await tx
          .update(customers)
          .set({
            fullName: dto.customerName,
            email: dto.customerEmail || customer.email,
            defaultAddress: dto.deliveryAddress,
            defaultCity: dto.deliveryCity,
            totalOrdersCount: sql`${customers.totalOrdersCount} + 1`,
            totalSpent: sql`${customers.totalSpent} + ${totalAmount.toFixed(2)}`,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, customer.id));
      }

      if (!customer) {
        throw new Error('Failed to resolve customer record');
      }

      // 6. Generate Human-Readable Order Number (RL-YYYYMMDD-XXXX)
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const orderNumber = `RL-${dateStr}-${randomSuffix}`;

      // 7. Insert Order
      const [newOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerId: customer.id,
          customerName: dto.customerName,
          customerPhone: dto.customerPhone,
          customerEmail: dto.customerEmail,
          deliveryAddress: dto.deliveryAddress,
          deliveryCity: dto.deliveryCity,
          deliveryZoneId: zone.id,
          deliveryCharge: deliveryCharge.toFixed(2),
          subtotalAmount: subtotalAmount.toFixed(2),
          discountAmount: discountAmount.toFixed(2),
          couponId: appliedCouponId,
          totalAmount: totalAmount.toFixed(2),
          paymentMethod: 'COD',
          status: 'pending',
          adminNotes: dto.orderNotes,
          ipAddress: clientIp,
          userAgent: userAgent || null,
          turnstileVerified: true,
        })
        .returning();

      if (!newOrder) {
        throw new Error('Failed to create order');
      }

      // 8. Insert Order Items & Decrement Stock atomically
      for (const item of orderItemsToInsert) {
        await tx.insert(orderItems).values({
          orderId: newOrder.id,
          variantId: item.variantId,
          productName: item.productName,
          variantVolumeMl: item.variantVolumeMl,
          sku: item.sku,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          totalPrice: item.totalPrice,
        });

        const variant = variantMap.get(item.variantId)!;
        const previousStock = variant.stockQuantity;
        const newStock = previousStock - item.quantity;

        // Decrement stock
        await tx
          .update(productVariants)
          .set({
            stockQuantity: newStock,
            updatedAt: new Date(),
          })
          .where(eq(productVariants.id, item.variantId));

        // Append to immutable inventory log
        await tx.insert(inventoryLogs).values({
          variantId: item.variantId,
          changeType: 'order_reserved',
          quantityChange: -item.quantity,
          previousStock,
          newStock,
          referenceId: newOrder.id,
          note: `COD Order reserved: ${orderNumber}`,
        });
      }

      this.logger.log(`Created atomic COD order ${orderNumber} for ${dto.customerPhone} (Total: ${totalAmount} BDT)`);

      return {
        orderId: newOrder.id,
        orderNumber: newOrder.orderNumber,
        status: newOrder.status,
        subtotalAmount,
        discountAmount,
        deliveryCharge,
        totalAmount,
      };
    });
  }
}
