import type { z } from 'zod';

export * from './schemas/catalog';
export * from './schemas/delivery';
export * from './schemas/env';
export * from './schemas/order';

// Inferred Types
import type {
  BrandSchema,
  FragranceNoteSchema,
  ProductSchema,
  ProductVariantSchema,
} from './schemas/catalog';
import type { DeliveryZoneSchema } from './schemas/delivery';
import type {
  CreateOrderDtoSchema,
  UpdateOrderStatusDtoSchema,
  CouponSchema,
} from './schemas/order';

export type Brand = z.infer<typeof BrandSchema>;
export type FragranceNote = z.infer<typeof FragranceNoteSchema>;
export type ProductVariant = z.infer<typeof ProductVariantSchema>;
export type Product = z.infer<typeof ProductSchema>;
export type DeliveryZone = z.infer<typeof DeliveryZoneSchema>;
export type CreateOrderDto = z.infer<typeof CreateOrderDtoSchema>;
export type UpdateOrderStatusDto = z.infer<typeof UpdateOrderStatusDtoSchema>;
export type Coupon = z.infer<typeof CouponSchema>;
