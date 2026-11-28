import type { z } from 'zod';

export * from './schemas/auth';
export * from './schemas/catalog';
export * from './schemas/delivery';
export * from './schemas/env';
export * from './schemas/order';

// Inferred Types
import type {
  AdminLoginSchema,
  AdminResetPasswordSchema,
  CustomerLoginSchema,
  CustomerProfileUpdateSchema,
  CustomerRegisterSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  TotpCodeSchema,
} from './schemas/auth';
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

export type CustomerLoginInput = z.infer<typeof CustomerLoginSchema>;
export type CustomerRegisterInput = z.infer<typeof CustomerRegisterSchema>;
export type CustomerProfileUpdateInput = z.infer<typeof CustomerProfileUpdateSchema>;
export type AdminLoginInput = z.infer<typeof AdminLoginSchema>;
export type TotpCodeInput = z.infer<typeof TotpCodeSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;
export type AdminResetPasswordInput = z.infer<typeof AdminResetPasswordSchema>;
export type Brand = z.infer<typeof BrandSchema>;
export type FragranceNote = z.infer<typeof FragranceNoteSchema>;
export type ProductVariant = z.infer<typeof ProductVariantSchema>;
export type Product = z.infer<typeof ProductSchema>;
export type DeliveryZone = z.infer<typeof DeliveryZoneSchema>;
export type CreateOrderDto = z.infer<typeof CreateOrderDtoSchema>;
export type UpdateOrderStatusDto = z.infer<typeof UpdateOrderStatusDtoSchema>;
export type Coupon = z.infer<typeof CouponSchema>;
