'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  FragranceConcentrationEnum,
  GenderEnum,
  LongevityEnum,
  SillageEnum,
  ProductDiscountTypeEnum,
  ProductVariantTypeEnum,
  ProductWorkspacePublishSchema,
  ScentFamilyEnum,
  SeasonEnum,
  StockStatusEnum,
  type FragranceConcentration,
  type Gender,
  type Longevity,
  type Sillage,
  type ProductDiscountType,
  type ProductVariantType,
  type ProductWorkspaceSave,
  type ScentFamily,
  type Season,
  type StockStatus,
} from '@ruvlora/shared';
import { EMPTY_PROSEMIRROR_DOC, extractPlainTextFromDoc } from '@/components/editor/tiptap-editor';
import type { SelectedNoteItem } from '@/components/products/note-tier-inputs';
import type { ProductEditorTabId } from '@/components/products/product-editor-shell';
import {
  saveAdminProductWorkspace,
  slugifyText,
  type AdminProductRecord,
} from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';
import { useCan } from '@/lib/use-admin-session';
import {
  buildSuggestedVariantSku,
  formatDefaultVariantName,
} from '@/components/products/variants/variant-types';

export interface WorkspaceVariantItem {
  id?: string | undefined;
  localId: string;
  variantType: ProductVariantType;
  variantName: string;
  sku: string;
  volumeMl: number;
  purchasePrice: string;
  price: string;
  discountType: ProductDiscountType;
  discountValue: string;
  stockQuantity: string;
  lowStockThreshold: string;
  isActive: boolean;
  isMain?: boolean;
  /** Plain text shown to shoppers; undefined on the main variant so saving never touches its note. */
  note?: string;
}

export interface WorkspaceImageItem {
  id?: string | undefined;
  localId: string;
  variantId: string;
  variantSku?: string | undefined;
  imageUrl: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface WorkspaceFaqItem {
  id?: string | undefined;
  localId: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export interface WorkspaceRelatedSummary {
  id: string;
  name: string;
  slug: string;
  basePrice: string;
  primaryImage?: string | null | undefined;
}

export interface ProductWorkspaceState {
  // Tab 1: Product Information
  name: string;
  slug: string;
  brandId: string;
  concentration: FragranceConcentration;
  gender: Gender;
  scentFamily: ScentFamily | '';
  longevity: Longevity | '';
  sillage: Sillage | '';
  seasons: Season[];
  skuPrefix: string;
  tags: string[];
  stockStatus: StockStatus;
  isFeatured: boolean;
  isNewArrival: boolean;
  shortDescription: string;
  descriptionJson: Record<string, unknown>;
  features: string[];
  notes: SelectedNoteItem[];

  // Main variant (saved from Product Information + Pricing tabs)
  mainVolumeMl: string;
  mainStockQuantity: string;
  mainSku: string;
  mainVariantId?: string | undefined;

  // Tabs 2-3: Pricing, SEO
  basePurchasePrice: string;
  basePrice: string;
  discountType: ProductDiscountType;
  discountValue: string;
  metaTitle: string;
  metaDescription: string;

  // Tab 3: Add Variants (additional variants only; the main variant is derived, see getAllVariants)
  variants: WorkspaceVariantItem[];

  // Tab 4: Media
  images: WorkspaceImageItem[];

  // Tab 5: FAQ
  faqs: WorkspaceFaqItem[];

  // Tab 6: Related Products
  relatedProducts: WorkspaceRelatedSummary[];
}

export interface PublishTabErrorGroup {
  tabId: ProductEditorTabId;
  tabLabel: string;
  messages: string[];
}

export function createInitialWorkspaceState(product?: AdminProductRecord): ProductWorkspaceState {
  if (!product) {
    return {
      name: '',
      slug: '',
      brandId: '',
      concentration: 'EDP',
      gender: 'unisex',
      scentFamily: '',
      longevity: '',
      sillage: '',
      seasons: [],
      skuPrefix: '',
      tags: [],
      stockStatus: 'in_stock',
      isFeatured: false,
      isNewArrival: false,
      shortDescription: '',
      descriptionJson: EMPTY_PROSEMIRROR_DOC,
      features: [],
      notes: [],
      mainVolumeMl: '',
      mainStockQuantity: '',
      mainSku: '',
      basePurchasePrice: '',
      basePrice: '',
      discountType: 'percentage',
      discountValue: '',
      metaTitle: '',
      metaDescription: '',
      variants: [],
      images: [],
      faqs: [],
      relatedProducts: [],
    };
  }

  const mainRecord = Array.isArray(product.variants)
    ? product.variants.find((v) => v.isMain)
    : undefined;

  return {
    name: product.name,
    slug: product.slug,
    brandId: product.brandId ?? '',
    concentration: (FragranceConcentrationEnum.safeParse(product.concentration).data ??
      'EDP') as FragranceConcentration,
    gender: (GenderEnum.safeParse(product.gender).data ?? 'unisex') as Gender,
    scentFamily: (ScentFamilyEnum.safeParse(product.scentFamily).data ?? '') as ScentFamily | '',
    longevity: (LongevityEnum.safeParse(product.longevity).data ?? '') as Longevity | '',
    sillage: (SillageEnum.safeParse(product.sillage).data ?? '') as Sillage | '',
    seasons: (Array.isArray(product.seasons)
      ? product.seasons.filter((s) => SeasonEnum.safeParse(s).success)
      : []) as Season[],
    skuPrefix: product.skuPrefix ?? '',
    tags: Array.isArray(product.tags) ? product.tags : [],
    stockStatus: (StockStatusEnum.safeParse(product.stockStatus).data ?? 'in_stock') as StockStatus,
    isFeatured: product.isFeatured,
    isNewArrival: product.isNewArrival,
    shortDescription: product.shortDescription ?? '',
    descriptionJson: product.descriptionJson ?? EMPTY_PROSEMIRROR_DOC,
    features: Array.isArray(product.features) ? product.features : [],
    notes: Array.isArray(product.notes)
      ? product.notes.map((n) => ({ name: n.name, noteType: n.noteType }))
      : [],
    mainVolumeMl: mainRecord ? String(mainRecord.volumeMl) : '',
    mainStockQuantity: mainRecord ? String(mainRecord.stockQuantity) : '',
    mainSku: mainRecord?.sku ?? '',
    mainVariantId: mainRecord?.id,
    basePurchasePrice:
      product.basePurchasePrice && Number(product.basePurchasePrice) > 0
        ? String(Number(product.basePurchasePrice))
        : '',
    basePrice:
      product.basePrice && Number(product.basePrice) > 0 ? String(Number(product.basePrice)) : '',
    discountType: (ProductDiscountTypeEnum.safeParse(product.discountType).data ??
      'percentage') as ProductDiscountType,
    discountValue:
      product.discountValue && Number(product.discountValue) > 0
        ? String(Number(product.discountValue))
        : '',
    metaTitle: product.metaTitle ?? '',
    metaDescription: product.metaDescription ?? '',
    variants: Array.isArray(product.variants)
      ? product.variants
          .filter((v) => !v.isMain)
          .map((v) => ({
            id: v.id,
            localId: v.id,
            variantType: (ProductVariantTypeEnum.safeParse(v.variantType).data ??
              'full_presentation') as ProductVariantType,
            variantName: v.variantName ?? `${v.volumeMl} ml`,
            sku: v.sku,
            volumeMl: v.volumeMl,
            purchasePrice: v.purchasePrice ? String(Number(v.purchasePrice)) : '',
            price: String(Number(v.price)),
            discountType: (ProductDiscountTypeEnum.safeParse(v.discountType).data ??
              'flat') as ProductDiscountType,
            discountValue: v.discountValue ? String(Number(v.discountValue)) : '',
            stockQuantity: String(v.stockQuantity),
            lowStockThreshold: String(v.lowStockThreshold),
            isActive: v.isActive,
            note: v.note ?? '',
          }))
      : [],
    images: Array.isArray(product.images)
      ? product.images.map((img) => {
          const matchedVariant = img.variantId
            ? product.variants?.find((v) => v.id === img.variantId)
            : undefined;
          return {
            id: img.id,
            localId: img.id,
            variantId: img.variantId ?? '',
            variantSku: matchedVariant?.sku,
            imageUrl: img.imageUrl,
            altText: img.altText ?? '',
            sortOrder: img.sortOrder,
            isPrimary: img.isPrimary,
          };
        })
      : [],
    faqs: Array.isArray(product.faqs)
      ? product.faqs.map((f) => ({
          id: f.id,
          localId: f.id,
          question: f.question,
          answer: f.answer,
          sortOrder: f.sortOrder,
          isActive: f.isActive,
        }))
      : [],
    relatedProducts: Array.isArray(product.relatedProducts)
      ? product.relatedProducts.map((r) => ({
          id: r.relatedProductId,
          name: r.name,
          slug: r.slug,
          basePrice: r.basePrice,
          primaryImage: r.primaryImage ?? null,
        }))
      : [],
  };
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

/**
 * The main variant is derived from the Product Information + Pricing fields.
 * Returns null until a valid bottle size has been entered.
 */
export function getMainVariant(state: ProductWorkspaceState): WorkspaceVariantItem | null {
  const ml = Number.parseInt(state.mainVolumeMl.trim(), 10);
  if (!Number.isFinite(ml) || ml <= 0) return null;

  const type: ProductVariantType = 'full_presentation';
  return {
    id: state.mainVariantId,
    localId: state.mainVariantId ?? 'main-variant',
    variantType: type,
    variantName: formatDefaultVariantName(type, ml),
    sku:
      state.mainSku.trim() ||
      buildSuggestedVariantSku(state.name, state.skuPrefix, state.concentration, type, ml),
    volumeMl: ml,
    purchasePrice: state.basePurchasePrice,
    price: state.basePrice,
    discountType: state.discountType,
    discountValue: state.discountValue,
    stockQuantity: String(Math.max(0, Number.parseInt(state.mainStockQuantity || '0', 10) || 0)),
    lowStockThreshold: '5',
    isActive: true,
    isMain: true,
  };
}

const MISSING_MAIN_VARIANT_NOTICE =
  'No main variant yet. Enter a Bottle Size (ml) in Product Information and save to create it.';

export type MainVariantSaveIssue = 'missing' | 'would-delete' | null;

/**
 * 'missing': no main variant yet (bottle size blank) - saving works but creates none.
 * 'would-delete': a main variant is already persisted and clearing the size would remove it.
 */
export function getMainVariantSaveIssue(state: ProductWorkspaceState): MainVariantSaveIssue {
  if (getMainVariant(state)) return null;
  return state.mainVariantId ? 'would-delete' : 'missing';
}

/** Main variant first, followed by additional variants. */
export function getAllVariants(state: ProductWorkspaceState): WorkspaceVariantItem[] {
  const main = getMainVariant(state);
  return main ? [main, ...state.variants] : state.variants;
}

export function buildWorkspacePayload(
  state: ProductWorkspaceState,
  saveMode: 'draft' | 'publish',
): ProductWorkspaceSave {
  const cleanedFeatures = state.features.map((f) => f.trim()).filter(Boolean);
  const cleanedTags = state.tags
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10);
  const resolvedSlug = state.slug.trim() || slugifyText(state.name);
  const allVariants = getAllVariants(state);

  return {
    saveMode,
    name: state.name.trim(),
    slug: resolvedSlug || null,
    brandId: state.brandId || null,
    concentration: state.concentration,
    gender: state.gender,
    scentFamily: state.scentFamily || null,
    longevity: state.longevity || null,
    sillage: state.sillage || null,
    seasons: state.seasons,
    skuPrefix: state.skuPrefix.trim() || null,
    shortDescription: state.shortDescription.trim() || null,
    descriptionJson: state.descriptionJson,
    features: cleanedFeatures,
    tags: cleanedTags,
    stockStatus: state.stockStatus,
    isFeatured: state.isFeatured,
    isNewArrival: state.isNewArrival,
    notes: state.notes,
    basePurchasePrice: parseOptionalNumber(state.basePurchasePrice),
    basePrice: parseOptionalNumber(state.basePrice) ?? 0,
    discountType: state.discountValue.trim() ? state.discountType : null,
    discountValue: parseOptionalNumber(state.discountValue),
    metaTitle: state.metaTitle.trim() || null,
    metaDescription: state.metaDescription.trim() || null,
    variants: allVariants.map((v) => ({
      ...(v.id ? { id: v.id } : {}),
      variantType: v.variantType,
      variantName: v.variantName.trim() || `${v.volumeMl} ml`,
      sku: v.sku.trim(),
      volumeMl: v.volumeMl,
      purchasePrice: parseOptionalNumber(v.purchasePrice),
      price: Number(v.price) || 0,
      discountType: v.discountValue.trim() ? v.discountType : null,
      discountValue: parseOptionalNumber(v.discountValue),
      stockQuantity: Math.max(0, Number.parseInt(v.stockQuantity || '0', 10) || 0),
      lowStockThreshold: Math.max(1, Number.parseInt(v.lowStockThreshold || '5', 10) || 5),
      isActive: v.isActive,
      isMain: v.isMain ?? false,
      ...(v.note !== undefined ? { note: v.note } : {}),
    })),
    images: state.images.map((img, idx) => {
      const matchedPersistedVariant = img.variantId
        ? allVariants.find((v) => v.id === img.variantId)
        : undefined;
      return {
        ...(img.id ? { id: img.id } : {}),
        variantId: matchedPersistedVariant?.id ?? null,
        variantSku: img.variantSku || null,
        imageUrl: img.imageUrl.trim(),
        altText: img.altText.trim(),
        sortOrder: idx,
        isPrimary: img.isPrimary,
      };
    }),
    faqs: state.faqs.map((faq, idx) => ({
      ...(faq.id ? { id: faq.id } : {}),
      question: faq.question.trim(),
      answer: faq.answer.trim(),
      sortOrder: idx,
      isActive: faq.isActive,
    })),
    relatedProductIds: state.relatedProducts.map((r) => r.id),
  } as ProductWorkspaceSave;
}

/** `seesCost: false` (no `products.costPrice`): the purchase price is hidden, so it isn't required. */
export function validateWorkspaceForPublish(
  state: ProductWorkspaceState,
  { seesCost = true }: { seesCost?: boolean } = {},
): PublishTabErrorGroup[] {
  const infoErrors: string[] = [];
  const pricingErrors: string[] = [];
  const seoErrors: string[] = [];
  const variantErrors: string[] = [];
  const mediaErrors: string[] = [];

  if (state.name.trim().length < 2) infoErrors.push('Product Name is required (min 2 characters).');
  const slug = state.slug.trim();
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    infoErrors.push('Valid kebab-case URL Slug is required.');
  }
  if (!state.brandId) infoErrors.push('Brand is required.');
  if (!state.scentFamily) infoErrors.push('Scent Family is required.');
  if (!state.longevity) infoErrors.push('Longevity is required.');
  if (state.seasons.length === 0) infoErrors.push('Select at least one Best Season.');
  if (state.tags.map((t) => t.trim()).filter(Boolean).length === 0) {
    infoErrors.push('Add at least one Tag.');
  }
  if (state.shortDescription.trim().length < 10) {
    infoErrors.push('Short Description must be at least 10 characters.');
  }
  if (extractPlainTextFromDoc(state.descriptionJson).length < 10) {
    infoErrors.push('Long Description must be at least 10 characters.');
  }
  if (state.features.map((f) => f.trim()).filter(Boolean).length === 0) {
    infoErrors.push('Add at least one Feature highlight.');
  }
  if (state.notes.length === 0) {
    infoErrors.push('Assign at least one Fragrance Note in the pyramid.');
  }

  const purchase = parseOptionalNumber(state.basePurchasePrice);
  const selling = parseOptionalNumber(state.basePrice);
  if (seesCost && (!purchase || purchase <= 0)) {
    pricingErrors.push('Base Purchase Price must be greater than 0.');
  }
  if (!selling || selling <= 0) {
    pricingErrors.push('Base Selling Price must be greater than 0.');
  }
  if (state.metaTitle.trim().length < 2) {
    seoErrors.push('Meta Title is required.');
  }
  if (state.metaDescription.trim().length < 10) {
    seoErrors.push('Meta Description must be at least 10 characters.');
  }

  if (!getMainVariant(state)) {
    infoErrors.push('Enter the Bottle Size (ml) for the main variant.');
  }

  const allVariants = getAllVariants(state);
  if (allVariants.length === 0) {
    variantErrors.push(
      'Add at least one variant (Full Presentation, Tester Unit, or Decant) before publishing.',
    );
  } else {
    const invalidVariant = allVariants.find(
      (v) => !v.sku.trim() || v.volumeMl <= 0 || Number(v.price) <= 0,
    );
    if (invalidVariant) {
      variantErrors.push('Every variant requires a valid SKU, bottle ml, and selling price > 0.');
    }
  }

  if (state.images.length === 0) {
    mediaErrors.push('Upload or attach at least one Thumbnail Image.');
  } else {
    if (!state.images.some((img) => img.isPrimary)) {
      mediaErrors.push('Select a primary Thumbnail Image.');
    }
    if (state.images.some((img) => img.altText.trim().length < 2)) {
      mediaErrors.push('Image Alt Text is required (min 2 characters).');
    }
  }

  const groups: PublishTabErrorGroup[] = [];
  if (infoErrors.length > 0) {
    groups.push({ tabId: 'information', tabLabel: 'Product Information', messages: infoErrors });
  }
  if (pricingErrors.length > 0) {
    groups.push({ tabId: 'pricing', tabLabel: 'Pricing', messages: pricingErrors });
  }
  if (seoErrors.length > 0) {
    groups.push({ tabId: 'seo', tabLabel: 'SEO', messages: seoErrors });
  }
  if (variantErrors.length > 0) {
    groups.push({ tabId: 'variants', tabLabel: 'Add Variants', messages: variantErrors });
  }
  if (mediaErrors.length > 0) {
    groups.push({ tabId: 'media', tabLabel: 'Media', messages: mediaErrors });
  }

  // Also run shared Zod schema as final belt-and-suspenders guard
  if (groups.length === 0) {
    const payload = buildWorkspacePayload(state, 'publish');
    const schema = seesCost
      ? ProductWorkspacePublishSchema
      : ProductWorkspacePublishSchema.omit({ basePurchasePrice: true });
    const check = schema.safeParse(payload);
    if (!check.success) {
      groups.push({
        tabId: 'information',
        tabLabel: 'Product Validation',
        messages: check.error.issues.map((i) => i.message),
      });
    }
  }

  return groups;
}

export interface ProductWorkspaceContextValue {
  productId?: string | undefined;
  isActive: boolean;
  isReadOnly: boolean;
  isDirty: boolean;
  isSaving: boolean;
  savingIntent: 'draft' | 'publish' | null;
  state: ProductWorkspaceState;
  slugLocked: boolean;
  setSlugLocked: React.Dispatch<React.SetStateAction<boolean>>;
  publishErrors: PublishTabErrorGroup[];
  clearPublishErrors: () => void;
  updateState: (updater: (prev: ProductWorkspaceState) => ProductWorkspaceState) => void;
  resetFields: (fields: Partial<ProductWorkspaceState>) => void;
  saveDraft: (nextTab?: ProductEditorTabId) => Promise<void>;
  publishProduct: () => Promise<void>;
  activeTab: ProductEditorTabId;
  goToTab: (tabId: ProductEditorTabId) => void;
}

/** True when a same-site link would take the user out of this product's editor. */
export function leavesEditor(href: string, origin: string, productId: string | undefined): boolean {
  const url = new URL(href, origin);
  if (url.origin !== origin) return false;
  return productId
    ? !url.pathname.startsWith(`/products/${productId}/`)
    : url.pathname !== '/products/new';
}

const LEAVE_PROMPT = 'You have unsaved changes to this product. Leave without saving?';

// shortcut: the browser back button is not guarded (App Router has no route-change hook); add one if Next ships it.
function useLeaveGuard(isDirty: boolean, productId: string | undefined): void {
  React.useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => event.preventDefault();
    const onClick = (event: MouseEvent): void => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.download) return;
      if (!leavesEditor(link.href, window.location.origin, productId)) return;
      if (!window.confirm(LEAVE_PROMPT)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    // Capture phase so the confirm runs before next/link starts a client-side navigation.
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [isDirty, productId]);
}

const ProductWorkspaceContext = React.createContext<ProductWorkspaceContextValue | null>(null);

export interface ProductWorkspaceProviderProps {
  initialProduct?: AdminProductRecord | undefined;
  activeTab: ProductEditorTabId;
  onTabChange?: ((tabId: ProductEditorTabId) => void) | undefined;
  children: React.ReactNode;
}

export function ProductWorkspaceProvider({
  initialProduct,
  activeTab,
  onTabChange,
  children,
}: ProductWorkspaceProviderProps): React.JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isReadOnly = !useCan('products.edit');
  const seesCost = useCan('products.costPrice');

  const [productId, setProductId] = React.useState<string | undefined>(initialProduct?.id);
  const [isActive, setIsActive] = React.useState<boolean>(initialProduct?.isActive ?? false);
  const [state, setState] = React.useState<ProductWorkspaceState>(() =>
    createInitialWorkspaceState(initialProduct),
  );
  const [slugLocked, setSlugLocked] = React.useState<boolean>(Boolean(initialProduct));
  const [baseline, setBaseline] = React.useState<string>(() =>
    JSON.stringify(createInitialWorkspaceState(initialProduct)),
  );
  const isDirty = React.useMemo(() => JSON.stringify(state) !== baseline, [state, baseline]);
  useLeaveGuard(isDirty, productId);
  const [savingIntent, setSavingIntent] = React.useState<'draft' | 'publish' | null>(null);
  const [publishErrors, setPublishErrors] = React.useState<PublishTabErrorGroup[]>([]);

  const initialMissingMain =
    initialProduct !== undefined && !getMainVariant(createInitialWorkspaceState(initialProduct));
  React.useEffect(() => {
    if (initialMissingMain) {
      toast.warning(MISSING_MAIN_VARIANT_NOTICE, { id: 'missing-main-variant' });
    }
  }, [initialMissingMain]);

  const clearPublishErrors = React.useCallback(() => setPublishErrors([]), []);

  const updateState = React.useCallback(
    (updater: (prev: ProductWorkspaceState) => ProductWorkspaceState) => {
      setState((prev) => updater(prev));
    },
    [],
  );

  const resetFields = React.useCallback((fields: Partial<ProductWorkspaceState>) => {
    setState((prev) => ({ ...prev, ...fields }));
  }, []);

  const goToTab = React.useCallback(
    (tabId: ProductEditorTabId) => {
      if (onTabChange) {
        onTabChange(tabId);
        return;
      }
      if (productId) {
        router.push(`/products/${productId}/${tabId}`);
      }
    },
    [onTabChange, productId, router],
  );

  /** Validates and saves with saveMode 'publish'; returns true when the product is live. */
  const savePublished = React.useCallback(
    async (intent: 'draft' | 'publish', successMessage: string): Promise<boolean> => {
      const groups = validateWorkspaceForPublish(state, { seesCost });
      if (groups.length > 0) {
        setPublishErrors(groups);
        toast.error(intent === 'publish' ? 'Cannot publish yet.' : 'Cannot save a live product.', {
          description:
            intent === 'publish'
              ? 'Complete the required fields listed below, or save as a draft.'
              : 'Complete the required fields listed below, or unpublish the product first.',
        });
        return false;
      }

      setSavingIntent(intent);
      try {
        const payload = buildWorkspacePayload(state, 'publish');
        const saved = await saveAdminProductWorkspace(payload, productId);
        setProductId(saved.id);
        setIsActive(saved.isActive);
        const savedState = createInitialWorkspaceState(saved);
        setState(savedState);
        setBaseline(JSON.stringify(savedState));
        queryClient.setQueryData(['admin', 'product', saved.id], saved);
        await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });

        toast.success(successMessage);
        if (!productId) {
          router.replace(`/products/${saved.id}/information`);
        }
        return true;
      } catch (err) {
        toast.error(
          err instanceof ApiError ? err.message : 'Unable to save product. Please try again.',
        );
        return false;
      } finally {
        setSavingIntent(null);
      }
    },
    [state, seesCost, productId, queryClient, router],
  );

  const saveDraft = React.useCallback(
    async (nextTab?: ProductEditorTabId) => {
      if (isReadOnly) return;
      setPublishErrors([]);

      // A published product stays published: Save updates it live instead of unpublishing it.
      if (isActive) {
        const ok = await savePublished('draft', 'Changes saved and live on the storefront.');
        if (ok && nextTab) goToTab(nextTab);
        return;
      }

      if (state.name.trim().length < 2) {
        toast.error(
          'Enter a Product Name (at least 2 characters) in Product Information to save as a draft.',
        );
        return;
      }

      const mainIssue = getMainVariantSaveIssue(state);
      if (mainIssue === 'would-delete') {
        toast.error(
          'Bottle Size cannot be empty: saving would delete the main variant. Enter a size in Product Information.',
        );
        return;
      }

      setSavingIntent('draft');
      try {
        const payload = buildWorkspacePayload(state, 'draft');
        const saved = await saveAdminProductWorkspace(payload, productId);
        setProductId(saved.id);
        setIsActive(saved.isActive);
        const savedState = createInitialWorkspaceState(saved);
        setState(savedState);
        setBaseline(JSON.stringify(savedState));
        queryClient.setQueryData(['admin', 'product', saved.id], saved);
        await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });

        if (mainIssue === 'missing') {
          toast.warning(MISSING_MAIN_VARIANT_NOTICE, { id: 'missing-main-variant' });
        } else {
          toast.success('Draft saved.');
        }

        if (!productId) {
          const targetTab = nextTab ?? activeTab;
          router.replace(`/products/${saved.id}/${targetTab}`);
        } else if (nextTab) {
          goToTab(nextTab);
        }
      } catch (err) {
        toast.error(
          err instanceof ApiError ? err.message : 'Unable to save draft. Please try again.',
        );
      } finally {
        setSavingIntent(null);
      }
    },
    [
      isReadOnly,
      isActive,
      savePublished,
      state,
      productId,
      queryClient,
      activeTab,
      router,
      goToTab,
    ],
  );

  const publishProduct = React.useCallback(async () => {
    if (isReadOnly) return;
    setPublishErrors([]);
    await savePublished('publish', 'Product published and live on the storefront.');
  }, [isReadOnly, savePublished]);

  return (
    <ProductWorkspaceContext.Provider
      value={{
        productId,
        isActive,
        isReadOnly,
        isDirty,
        isSaving: savingIntent !== null,
        savingIntent,
        state,
        slugLocked,
        setSlugLocked,
        publishErrors,
        clearPublishErrors,
        updateState,
        resetFields,
        saveDraft,
        publishProduct,
        activeTab,
        goToTab,
      }}
    >
      {children}
    </ProductWorkspaceContext.Provider>
  );
}

export function useProductWorkspace(): ProductWorkspaceContextValue {
  const ctx = React.useContext(ProductWorkspaceContext);
  if (!ctx) {
    throw new Error('useProductWorkspace must be used inside ProductWorkspaceProvider');
  }
  return ctx;
}
