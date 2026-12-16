import type { z } from 'zod';

export * from './schemas/auth';
export * from './schemas/catalog';
export * from './schemas/delivery';
export * from './schemas/env';
export * from './schemas/order';
export * from './schemas/order-admin';
export * from './schemas/customer-orders';
export * from './schemas/customer-addresses';
export * from './schemas/wishlist';
export * from './schemas/admin-users';
export * from './schemas/permissions';
export * from './schemas/coupon-admin';
export * from './schemas/banner-admin';
export * from './schemas/site-content';
export * from './schemas/blocklist';
export * from './schemas/reviews';
export * from './schemas/redirects';
export * from './schemas/cms-pages';
export * from './schemas/fraud-check';
export * from './schemas/customer-admin';
export * from './schemas/report';
export * from './schemas/dashboard';
export * from './sales-report-csv';
export * from './sales-period';
export * from './schemas/media';
export * from './schemas/meta-events';
export * from './pricing';
export * from './invoice';
export * from './coupon-rules';
export * from './bangladesh-locations';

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
  FragranceConcentrationEnum,
  FragranceNoteSchema,
  GenderEnum,
  LongevityEnum,
  NoteCategoryEnum,
  NoteTierEnum,
  OccasionEnum,
  ProductInformationCreateSchema,
  ProductInformationUpdateSchema,
  ProductWorkspaceDraftSchema,
  ProductWorkspacePublishSchema,
  ProductWorkspaceSaveSchema,
  AdminVariantInputSchema,
  AdminImageInputSchema,
  AdminFaqInputSchema,
  AdminProductBulkImportResultSchema,
  AdminProductBulkImportSchema,
  AdminProductBulkStatusSchema,
  AdminProductListQuerySchema,
  AdminStockStateEnum,
  ProductDiscountTypeEnum,
  ProductSchema,
  ProductVariantSchema,
  ProductVariantTypeEnum,
  ScentFamilyEnum,
  SeasonEnum,
  SillageEnum,
  StockStatusEnum,
} from './schemas/catalog';
import type { DeliveryZoneSchema } from './schemas/delivery';
import type {
  CreateOrderDtoSchema,
  UpdateOrderStatusDtoSchema,
  CouponSchema,
} from './schemas/order';
import type {
  AdminOrderBulkResultSchema,
  AdminOrderBulkStatusSchema,
  AdminOrderEditDetailsSchema,
  AdminOrderEditItemsSchema,
  AdminReturnsSummaryQuerySchema,
  AdminReturnReasonSchema,
  AdminReturnsSummarySchema,
  AdminNewOrdersQuerySchema,
  AdminNewOrdersSchema,
  AdminOrderIdsSchema,
  AdminCustomerLookupSchema,
  AdminCustomerSearchQuerySchema,
  AdminCustomerSuggestionSchema,
  AdminCustomerSearchResponseSchema,
  AdminManualOrderResultSchema,
  AdminManualOrderSchema,
  AdminVariantSearchItemSchema,
  AdminVariantSearchResponseSchema,
  ManualOrderSourceEnum,
  AdminOrderDetailItemSchema,
  AdminOrderDetailSchema,
  AdminOrderHistoryEntrySchema,
  AdminOrderItemSummarySchema,
  AdminOrderListItemSchema,
  AdminOrderListQuerySchema,
  AdminOrderListResponseSchema,
  AdminOrderNotesSchema,
  AdminOrderSortEnum,
  AdminOrderStatusCountsSchema,
  OrderSourceEnum,
} from './schemas/order-admin';
import type { OrderStatusEnum } from './schemas/order';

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
export type ProductVariantType = z.infer<typeof ProductVariantTypeEnum>;
export type Product = z.infer<typeof ProductSchema>;
export type ProductInformationCreate = z.infer<typeof ProductInformationCreateSchema>;
export type ProductInformationUpdate = z.infer<typeof ProductInformationUpdateSchema>;
export type ProductWorkspaceDraft = z.infer<typeof ProductWorkspaceDraftSchema>;
export type ProductWorkspacePublish = z.infer<typeof ProductWorkspacePublishSchema>;
export type ProductWorkspaceSave = z.infer<typeof ProductWorkspaceSaveSchema>;
export type AdminVariantInput = z.infer<typeof AdminVariantInputSchema>;
export type AdminImageInput = z.infer<typeof AdminImageInputSchema>;
export type AdminFaqInput = z.infer<typeof AdminFaqInputSchema>;
export type AdminProductBulkStatus = z.infer<typeof AdminProductBulkStatusSchema>;
export type AdminProductBulkImport = z.infer<typeof AdminProductBulkImportSchema>;
export type AdminProductBulkImportResult = z.infer<typeof AdminProductBulkImportResultSchema>;
export type AdminProductListQuery = z.infer<typeof AdminProductListQuerySchema>;
export type AdminStockState = z.infer<typeof AdminStockStateEnum>;
export type ProductDiscountType = z.infer<typeof ProductDiscountTypeEnum>;
export type FragranceConcentration = z.infer<typeof FragranceConcentrationEnum>;
export type Gender = z.infer<typeof GenderEnum>;
export type ScentFamily = z.infer<typeof ScentFamilyEnum>;
export type Longevity = z.infer<typeof LongevityEnum>;
export type Sillage = z.infer<typeof SillageEnum>;
export type StockStatus = z.infer<typeof StockStatusEnum>;
export type Season = z.infer<typeof SeasonEnum>;
export type Occasion = z.infer<typeof OccasionEnum>;
export type NoteTier = z.infer<typeof NoteTierEnum>;
export type NoteCategory = z.infer<typeof NoteCategoryEnum>;
export type DeliveryZone = z.infer<typeof DeliveryZoneSchema>;
export type CreateOrderDto = z.infer<typeof CreateOrderDtoSchema>;
export type UpdateOrderStatusDto = z.infer<typeof UpdateOrderStatusDtoSchema>;
export type Coupon = z.infer<typeof CouponSchema>;
export type OrderStatus = z.infer<typeof OrderStatusEnum>;
export type OrderSource = z.infer<typeof OrderSourceEnum>;
export type AdminOrderSort = z.infer<typeof AdminOrderSortEnum>;
export type AdminOrderListQuery = z.infer<typeof AdminOrderListQuerySchema>;
export type AdminOrderItemSummary = z.infer<typeof AdminOrderItemSummarySchema>;
export type AdminOrderListItem = z.infer<typeof AdminOrderListItemSchema>;
export type AdminOrderStatusCounts = z.infer<typeof AdminOrderStatusCountsSchema>;
export type AdminOrderListResponse = z.infer<typeof AdminOrderListResponseSchema>;
export type AdminOrderDetailItem = z.infer<typeof AdminOrderDetailItemSchema>;
export type AdminOrderHistoryEntry = z.infer<typeof AdminOrderHistoryEntrySchema>;
export type AdminOrderDetail = z.infer<typeof AdminOrderDetailSchema>;
export type AdminOrderNotes = z.infer<typeof AdminOrderNotesSchema>;
/** Parsed manual order (API side). */
export type AdminManualOrder = z.infer<typeof AdminManualOrderSchema>;
/** What the admin form sends (before defaults/normalising). */
export type AdminManualOrderInput = z.input<typeof AdminManualOrderSchema>;
export type AdminManualOrderResult = z.infer<typeof AdminManualOrderResultSchema>;
export type ManualOrderSource = z.infer<typeof ManualOrderSourceEnum>;
export type AdminCustomerLookup = z.infer<typeof AdminCustomerLookupSchema>;
export type AdminCustomerSearchQuery = z.infer<typeof AdminCustomerSearchQuerySchema>;
export type AdminCustomerSuggestion = z.infer<typeof AdminCustomerSuggestionSchema>;
export type AdminCustomerSearchResponse = z.infer<typeof AdminCustomerSearchResponseSchema>;
export type AdminVariantSearchItem = z.infer<typeof AdminVariantSearchItemSchema>;
export type AdminVariantSearchResponse = z.infer<typeof AdminVariantSearchResponseSchema>;
export type AdminOrderIds = z.infer<typeof AdminOrderIdsSchema>;
export type AdminOrderBulkResult = z.infer<typeof AdminOrderBulkResultSchema>;
export type AdminOrderBulkStatus = z.infer<typeof AdminOrderBulkStatusSchema>;
export type AdminOrderEditDetails = z.infer<typeof AdminOrderEditDetailsSchema>;
export type AdminOrderEditDetailsInput = z.input<typeof AdminOrderEditDetailsSchema>;
export type AdminOrderEditItems = z.infer<typeof AdminOrderEditItemsSchema>;
export type AdminOrderEditItemsInput = z.input<typeof AdminOrderEditItemsSchema>;
export type AdminReturnsSummaryQuery = z.infer<typeof AdminReturnsSummaryQuerySchema>;
export type AdminReturnReason = z.infer<typeof AdminReturnReasonSchema>;
export type AdminReturnsSummary = z.infer<typeof AdminReturnsSummarySchema>;
export type AdminNewOrdersQuery = z.infer<typeof AdminNewOrdersQuerySchema>;
export type AdminNewOrders = z.infer<typeof AdminNewOrdersSchema>;
export * from './error-event-scrub';
