'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, ChevronDown } from 'lucide-react';
import {
  FragranceConcentrationEnum,
  GenderEnum,
  LongevityEnum,
  OccasionEnum,
  ProductInformationCreateSchema,
  ScentFamilyEnum,
  SeasonEnum,
  SillageEnum,
  StockStatusEnum,
  type FragranceConcentration,
  type Gender,
  type Longevity,
  type Occasion,
  type ProductInformationCreate,
  type ScentFamily,
  type Season,
  type Sillage,
  type StockStatus,
} from '@ruvlora/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  EMPTY_PROSEMIRROR_DOC,
  TiptapEditor,
  extractPlainTextFromDoc,
} from '@/components/editor/tiptap-editor';
import { NotesSelector, type SelectedNoteItem } from '@/components/products/notes-selector';
import { QuickBrandDialog } from '@/components/products/quick-brand-dialog';
import { TagChipInput } from '@/components/products/tag-chip-input';
import { HighlightsEditor } from '@/components/products/highlights-editor';
import {
  createAdminProductInformation,
  listBrands,
  listFragranceNotes,
  slugifyText,
  updateAdminProductInformation,
  type AdminBrandRecord,
  type AdminFragranceNoteRecord,
  type AdminProductRecord,
} from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

const GENDER_LABELS: Record<Gender, string> = {
  unisex: 'Unisex',
  male: 'Men',
  female: 'Women',
};

const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
  pre_order: 'Pre-Order',
};

const LONGEVITY_LABELS: Record<Longevity, string> = {
  moderate: 'Moderate (4–6 hrs)',
  long_lasting: 'Long-Lasting (7–10 hrs)',
  eternal: 'Eternal (12+ hrs)',
};

const SILLAGE_LABELS: Record<Sillage, string> = {
  intimate: 'Intimate',
  moderate: 'Moderate',
  strong: 'Strong',
  enormous: 'Enormous',
};

interface FormValues {
  name: string;
  slug: string;
  brandId: string;
  concentration: FragranceConcentration;
  gender: Gender;
  scentFamily: ScentFamily | '';
  skuPrefix: string;
  tags: string[];
  stockStatus: StockStatus;
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  shortDescription: string;
  descriptionJson: Record<string, unknown>;
  features: string[];
  seasons: Season[];
  occasions: Occasion[];
  longevity: Longevity | '';
  sillage: Sillage | '';
  perfumer: string;
  releaseYear: string;
  notes: SelectedNoteItem[];
}

function buildInitialValues(product?: AdminProductRecord): FormValues {
  if (!product) {
    return {
      name: '',
      slug: '',
      brandId: '',
      concentration: 'EDP',
      gender: 'unisex',
      scentFamily: '',
      skuPrefix: '',
      tags: [],
      stockStatus: 'in_stock',
      isActive: true,
      isFeatured: false,
      isNewArrival: false,
      shortDescription: '',
      descriptionJson: EMPTY_PROSEMIRROR_DOC,
      features: [],
      seasons: [],
      occasions: [],
      longevity: '',
      sillage: '',
      perfumer: '',
      releaseYear: '',
      notes: [],
    };
  }

  return {
    name: product.name,
    slug: product.slug,
    brandId: product.brandId,
    concentration: (FragranceConcentrationEnum.safeParse(product.concentration).data ??
      'EDP') as FragranceConcentration,
    gender: (GenderEnum.safeParse(product.gender).data ?? 'unisex') as Gender,
    scentFamily: (ScentFamilyEnum.safeParse(product.scentFamily).data ?? '') as ScentFamily | '',
    skuPrefix: product.skuPrefix ?? '',
    tags: Array.isArray(product.tags) ? product.tags : [],
    stockStatus: (StockStatusEnum.safeParse(product.stockStatus).data ?? 'in_stock') as StockStatus,
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    isNewArrival: product.isNewArrival,
    shortDescription: product.shortDescription ?? '',
    descriptionJson: product.descriptionJson ?? EMPTY_PROSEMIRROR_DOC,
    features: Array.isArray(product.features) ? product.features : [],
    seasons: (Array.isArray(product.seasons)
      ? product.seasons.filter((s) => SeasonEnum.safeParse(s).success)
      : []) as Season[],
    occasions: (Array.isArray(product.occasions)
      ? product.occasions.filter((o) => OccasionEnum.safeParse(o).success)
      : []) as Occasion[],
    longevity: (LongevityEnum.safeParse(product.longevity).data ?? '') as Longevity | '',
    sillage: (SillageEnum.safeParse(product.sillage).data ?? '') as Sillage | '',
    perfumer: product.perfumer ?? '',
    releaseYear: product.releaseYear ? String(product.releaseYear) : '',
    notes: Array.isArray(product.notes)
      ? product.notes.map((n) => ({ noteId: n.noteId, noteType: n.noteType }))
      : [],
  };
}

export interface ProductInformationFormProps {
  mode: 'create' | 'edit';
  initialProduct?: AdminProductRecord | undefined;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}

export function ProductInformationForm({
  mode,
  initialProduct,
  onDirtyChange,
}: ProductInformationFormProps): React.JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isReadOnly } = useAdminSession();

  const [values, setValues] = React.useState<FormValues>(() => buildInitialValues(initialProduct));
  const [slugLocked, setSlugLocked] = React.useState(mode === 'edit');
  const [showSlugInput, setShowSlugInput] = React.useState(false);
  const [showFragranceProfile, setShowFragranceProfile] = React.useState(false);
  const [isDirty, setIsDirty] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [bannerError, setBannerError] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [savingIntent, setSavingIntent] = React.useState<'save' | 'next' | null>(null);
  const [brandDialogOpen, setBrandDialogOpen] = React.useState(false);

  const brandsQuery = useQuery({
    queryKey: ['admin', 'brands'],
    queryFn: listBrands,
    staleTime: 60_000,
  });

  const notesQuery = useQuery({
    queryKey: ['admin', 'notes'],
    queryFn: listFragranceNotes,
    staleTime: 60_000,
  });

  const [extraBrands, setExtraBrands] = React.useState<AdminBrandRecord[]>([]);
  const [extraNotes, setExtraNotes] = React.useState<AdminFragranceNoteRecord[]>([]);

  const brands = React.useMemo(() => {
    const base = brandsQuery.data ?? [];
    const seen = new Set(base.map((b) => b.id));
    return [...base, ...extraBrands.filter((b) => !seen.has(b.id))];
  }, [brandsQuery.data, extraBrands]);

  const availableNotes = React.useMemo(() => {
    const base = notesQuery.data ?? [];
    const seen = new Set(base.map((n) => n.id));
    return [...base, ...extraNotes.filter((n) => !seen.has(n.id))];
  }, [notesQuery.data, extraNotes]);

  const markDirty = React.useCallback(() => {
    setIsDirty(true);
    onDirtyChange?.(true);
  }, [onDirtyChange]);

  const updateField = <K extends keyof FormValues>(key: K, value: FormValues[K]): void => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setToastMessage(null);
    markDirty();
  };

  const handleNameChange = (nextName: string): void => {
    setValues((prev) => ({
      ...prev,
      name: nextName,
      slug: !slugLocked ? slugifyText(nextName) : prev.slug,
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next['name'];
      if (!slugLocked) delete next['slug'];
      return next;
    });
    setToastMessage(null);
    markDirty();
  };

  const toggleMultiOption = <T extends string>(
    list: T[],
    item: T,
    key: 'seasons' | 'occasions',
  ): void => {
    if (isReadOnly) return;
    const exists = list.includes(item);
    const next = exists ? list.filter((entry) => entry !== item) : [...list, item];
    updateField(key, next as FormValues[typeof key]);
  };

  const handleClearAll = (): void => {
    if (isReadOnly) return;
    if (isDirty && typeof window !== 'undefined') {
      const ok = window.confirm('Reset all Product Information fields?');
      if (!ok) return;
    }
    setValues(buildInitialValues(mode === 'edit' ? initialProduct : undefined));
    setFieldErrors({});
    setBannerError(null);
    setToastMessage(null);
    setIsDirty(false);
    onDirtyChange?.(false);
  };

  const handleSubmit = async (intent: 'save' | 'next'): Promise<void> => {
    if (isReadOnly) return;
    setBannerError(null);
    setToastMessage(null);
    setFieldErrors({});

    const cleanedFeatures = values.features.map((f) => f.trim()).filter(Boolean);
    const cleanedTags = values.tags.map((t) => t.trim()).filter(Boolean);

    const parsedYear = values.releaseYear.trim()
      ? Number.parseInt(values.releaseYear.trim(), 10)
      : null;

    if (values.releaseYear.trim() && Number.isNaN(parsedYear)) {
      setFieldErrors({ releaseYear: 'Release year must be a valid 4-digit year.' });
      setShowFragranceProfile(true);
      return;
    }

    const longText = extractPlainTextFromDoc(values.descriptionJson);
    if (longText.length < 10) {
      setFieldErrors({
        descriptionJson: 'Long description must contain at least 10 characters.',
      });
      return;
    }

    const payload: ProductInformationCreate = {
      brandId: values.brandId,
      name: values.name.trim(),
      slug: values.slug.trim(),
      concentration: values.concentration,
      gender: values.gender,
      scentFamily: values.scentFamily || null,
      skuPrefix: values.skuPrefix.trim() || null,
      shortDescription: values.shortDescription.trim(),
      descriptionJson: values.descriptionJson,
      features: cleanedFeatures,
      tags: cleanedTags,
      seasons: values.seasons,
      occasions: values.occasions,
      longevity: values.longevity || null,
      sillage: values.sillage || null,
      perfumer: values.perfumer.trim() || null,
      releaseYear: parsedYear,
      stockStatus: values.stockStatus,
      isActive: values.isActive,
      isFeatured: values.isFeatured,
      isNewArrival: values.isNewArrival,
      basePrice: initialProduct ? Number(initialProduct.basePrice) || 0 : 0,
      notes: values.notes,
    };

    const validation = ProductInformationCreateSchema.safeParse(payload);
    if (!validation.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      if (nextErrors['slug']) {
        setShowSlugInput(true);
      }
      setBannerError('Please fill in the highlighted required fields.');
      return;
    }

    setSavingIntent(intent);
    try {
      if (mode === 'create') {
        const created = await createAdminProductInformation(validation.data);
        await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
        queryClient.setQueryData(['admin', 'product', created.id], created);
        setIsDirty(false);
        onDirtyChange?.(false);

        if (intent === 'next') {
          router.push(`/products/${created.id}/pricing-seo`);
        } else {
          router.push(`/products/${created.id}/information`);
        }
      } else if (initialProduct) {
        const updated = await updateAdminProductInformation(initialProduct.id, validation.data);
        queryClient.setQueryData(['admin', 'product', initialProduct.id], updated);
        await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
        setIsDirty(false);
        onDirtyChange?.(false);

        if (intent === 'next') {
          router.push(`/products/${initialProduct.id}/pricing-seo`);
        } else {
          setToastMessage('Product Information saved.');
        }
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setBannerError(err.message);
        if (err.status === 409 && err.message.toLowerCase().includes('slug')) {
          setFieldErrors((prev) => ({ ...prev, slug: err.message }));
          setShowSlugInput(true);
        }
      } else {
        setBannerError('Unable to save product information. Please retry.');
      }
    } finally {
      setSavingIntent(null);
    }
  };

  const optionalSummaryParts: string[] = [];
  if (values.notes.length > 0) optionalSummaryParts.push(`${values.notes.length} notes`);
  if (values.longevity) optionalSummaryParts.push(LONGEVITY_LABELS[values.longevity]);
  if (values.seasons.length > 0) optionalSummaryParts.push(`${values.seasons.length} seasons`);

  return (
    <div className="border-ledger bg-paper rounded-xl border p-6 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-espresso text-lg font-semibold">Product Information</h2>
        {isReadOnly ? <Badge variant="neutral">Read-only (Staff)</Badge> : null}
      </div>

      {bannerError ? (
        <div
          role="alert"
          className="border-status-danger-border bg-status-danger-bg text-status-danger-ink mb-5 flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-sm"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{bannerError}</span>
        </div>
      ) : null}

      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="border-status-success-border bg-status-success-bg text-status-success-ink mb-5 flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit('save');
        }}
        noValidate
        className="space-y-6"
      >
        {/* Clean 2-Column Layout matching screen-1.jpg */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
          {/* LEFT COLUMN */}
          <div className="space-y-4">
            {/* Product Name + Inline Slug Preview */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-name" required>
                  Product Name
                </Label>
                {!isReadOnly ? (
                  <button
                    type="button"
                    onClick={() => setShowSlugInput((prev) => !prev)}
                    className="text-btn-blue cursor-pointer text-xs font-medium hover:underline"
                  >
                    {showSlugInput ? 'Hide slug' : 'Edit slug'}
                  </button>
                ) : null}
              </div>
              <Input
                id="product-name"
                value={values.name}
                disabled={isReadOnly}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Enter Product Name here"
                aria-invalid={Boolean(fieldErrors['name'])}
              />
              {fieldErrors['name'] ? (
                <p className="text-status-danger-ink text-xs">{fieldErrors['name']}</p>
              ) : null}

              {showSlugInput ? (
                <div className="pt-1.5">
                  <Label htmlFor="product-slug" required className="mb-1 text-xs">
                    URL Slug
                  </Label>
                  <Input
                    id="product-slug"
                    value={values.slug}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      setSlugLocked(true);
                      updateField('slug', e.target.value.toLowerCase());
                    }}
                    placeholder="liquid-brun-eau-de-parfum"
                    className="h-9 font-mono text-xs"
                    aria-invalid={Boolean(fieldErrors['slug'])}
                  />
                  {fieldErrors['slug'] ? (
                    <p className="text-status-danger-ink mt-1 text-xs">{fieldErrors['slug']}</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-muted truncate font-mono text-[11px]">
                  /product/{values.slug || 'auto-generated-slug'}
                </p>
              )}
            </div>

            {/* Brand */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-brand" required>
                  Brand
                </Label>
                {!isReadOnly ? (
                  <button
                    type="button"
                    onClick={() => setBrandDialogOpen(true)}
                    className="text-btn-blue cursor-pointer text-xs font-medium hover:underline"
                  >
                    + Add Brand
                  </button>
                ) : null}
              </div>
              <Select
                id="product-brand"
                value={values.brandId}
                disabled={isReadOnly}
                onChange={(e) => updateField('brandId', e.target.value)}
                aria-invalid={Boolean(fieldErrors['brandId'])}
              >
                <option value="">Select Brand</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </Select>
              {fieldErrors['brandId'] ? (
                <p className="text-status-danger-ink text-xs">{fieldErrors['brandId']}</p>
              ) : null}
            </div>

            {/* Concentration & Gender */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-concentration" required>
                  Concentration
                </Label>
                <Select
                  id="product-concentration"
                  value={values.concentration}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateField('concentration', e.target.value as FragranceConcentration)
                  }
                >
                  {FragranceConcentrationEnum.options.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-gender" required>
                  Gender
                </Label>
                <Select
                  id="product-gender"
                  value={values.gender}
                  disabled={isReadOnly}
                  onChange={(e) => updateField('gender', e.target.value as Gender)}
                >
                  {GenderEnum.options.map((g) => (
                    <option key={g} value={g}>
                      {GENDER_LABELS[g]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Scent Family & SKU Prefix */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-scent-family">Scent Family</Label>
                <Select
                  id="product-scent-family"
                  value={values.scentFamily}
                  disabled={isReadOnly}
                  onChange={(e) => updateField('scentFamily', e.target.value as ScentFamily | '')}
                >
                  <option value="">Select Scent Family</option>
                  {ScentFamilyEnum.options.map((family) => (
                    <option key={family} value={family}>
                      {family}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-sku-prefix">SKU Prefix (Optional)</Label>
                <Input
                  id="product-sku-prefix"
                  value={values.skuPrefix}
                  disabled={isReadOnly}
                  onChange={(e) => updateField('skuPrefix', e.target.value.toUpperCase())}
                  placeholder="e.g. FA-LIQBRUN"
                  className="font-mono text-xs"
                />
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-1.5">
              <Label htmlFor="product-tags" required>
                Tags
              </Label>
              <TagChipInput
                id="product-tags"
                tags={values.tags}
                disabled={isReadOnly}
                hasError={Boolean(fieldErrors['tags'])}
                onChange={(nextTags) => updateField('tags', nextTags)}
              />
              {fieldErrors['tags'] ? (
                <p className="text-status-danger-ink text-xs">{fieldErrors['tags']}</p>
              ) : null}
            </div>

            {/* Stock Status & Visibility */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-stock-status" required>
                  Stock Status
                </Label>
                <Select
                  id="product-stock-status"
                  value={values.stockStatus}
                  disabled={isReadOnly}
                  onChange={(e) => updateField('stockStatus', e.target.value as StockStatus)}
                >
                  {StockStatusEnum.options.map((status) => (
                    <option key={status} value={status}>
                      {STOCK_STATUS_LABELS[status]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-visibility">Visibility</Label>
                <Select
                  id="product-visibility"
                  value={values.isActive ? 'published' : 'draft'}
                  disabled={isReadOnly}
                  onChange={(e) => updateField('isActive', e.target.value === 'published')}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </Select>
              </div>
            </div>

            {/* Minimal Inline Merchandising Flags */}
            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="text-espresso inline-flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={values.isFeatured}
                  disabled={isReadOnly}
                  onChange={(e) => updateField('isFeatured', e.target.checked)}
                  className="border-strong accent-btn-blue h-4 w-4 rounded-xs"
                />
                <span>Featured</span>
              </label>

              <label className="text-espresso inline-flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={values.isNewArrival}
                  disabled={isReadOnly}
                  onChange={(e) => updateField('isNewArrival', e.target.checked)}
                  className="border-strong accent-btn-blue h-4 w-4 rounded-xs"
                />
                <span>New Arrival</span>
              </label>
            </div>
          </div>

          {/* RIGHT COLUMN matching screen-1.jpg */}
          <div className="space-y-4">
            {/* Short Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-short-description" required>
                  Short Description
                </Label>
                <span className="text-muted font-mono text-[11px]">
                  {values.shortDescription.length}/400
                </span>
              </div>
              <Textarea
                id="product-short-description"
                rows={4}
                maxLength={400}
                disabled={isReadOnly}
                value={values.shortDescription}
                onChange={(e) => updateField('shortDescription', e.target.value)}
                placeholder="Description"
                aria-invalid={Boolean(fieldErrors['shortDescription'])}
                className={fieldErrors['shortDescription'] ? 'border-btn-red' : undefined}
              />
              {fieldErrors['shortDescription'] ? (
                <p className="text-status-danger-ink text-xs">{fieldErrors['shortDescription']}</p>
              ) : null}
            </div>

            {/* Long Description (Tiptap ProseMirror JSON) */}
            <div className="space-y-1.5">
              <Label htmlFor="product-long-description" required>
                Long Description
              </Label>
              <TiptapEditor
                id="product-long-description"
                value={values.descriptionJson}
                disabled={isReadOnly}
                hasError={Boolean(fieldErrors['descriptionJson'])}
                onChange={(nextJson) => updateField('descriptionJson', nextJson)}
              />
              {fieldErrors['descriptionJson'] ? (
                <p className="text-status-danger-ink text-xs">{fieldErrors['descriptionJson']}</p>
              ) : null}
            </div>

            {/* Features */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-features" required>
                  Features
                </Label>
                <span className="text-muted text-[11px]">One highlight per line</span>
              </div>
              <HighlightsEditor
                id="product-features"
                features={values.features}
                disabled={isReadOnly}
                hasError={Boolean(fieldErrors['features'])}
                onChange={(nextFeatures) => updateField('features', nextFeatures)}
              />
              {fieldErrors['features'] ? (
                <p className="text-status-danger-ink text-xs">{fieldErrors['features']}</p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Collapsible Fragrance Notes & Performance Profile */}
        <div className="border-ledger border-t pt-4">
          <button
            type="button"
            aria-expanded={showFragranceProfile}
            onClick={() => setShowFragranceProfile((prev) => !prev)}
            className="text-espresso hover:text-btn-blue flex w-full cursor-pointer items-center justify-between py-1 text-left text-sm font-medium transition-colors duration-150"
          >
            <span>
              Fragrance Notes Pyramid &amp; Performance (Optional)
              {optionalSummaryParts.length > 0 ? (
                <span className="text-muted ml-2 text-xs font-normal">
                  ({optionalSummaryParts.join(' · ')})
                </span>
              ) : null}
            </span>
            <ChevronDown
              className={cn(
                'text-walnut h-4 w-4 transition-transform duration-150',
                showFragranceProfile ? 'rotate-180' : '',
              )}
              aria-hidden="true"
            />
          </button>

          {showFragranceProfile ? (
            <div className="mt-4 space-y-5">
              <NotesSelector
                availableNotes={availableNotes}
                selectedNotes={values.notes}
                disabled={isReadOnly}
                onChange={(nextNotes) => updateField('notes', nextNotes)}
                onNoteCreated={(created) => {
                  setExtraNotes((prev) => [...prev, created]);
                  void queryClient.invalidateQueries({ queryKey: ['admin', 'notes'] });
                }}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="product-longevity">Longevity</Label>
                  <Select
                    id="product-longevity"
                    value={values.longevity}
                    disabled={isReadOnly}
                    onChange={(e) => updateField('longevity', e.target.value as Longevity | '')}
                  >
                    <option value="">Select Longevity</option>
                    {LongevityEnum.options.map((l) => (
                      <option key={l} value={l}>
                        {LONGEVITY_LABELS[l]}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="product-sillage">Sillage</Label>
                  <Select
                    id="product-sillage"
                    value={values.sillage}
                    disabled={isReadOnly}
                    onChange={(e) => updateField('sillage', e.target.value as Sillage | '')}
                  >
                    <option value="">Select Sillage</option>
                    {SillageEnum.options.map((s) => (
                      <option key={s} value={s}>
                        {SILLAGE_LABELS[s]}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="product-perfumer">Perfumer</Label>
                  <Input
                    id="product-perfumer"
                    value={values.perfumer}
                    disabled={isReadOnly}
                    onChange={(e) => updateField('perfumer', e.target.value)}
                    placeholder="e.g. Hamid Merati-Kashani"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="product-release-year">Release Year</Label>
                  <Input
                    id="product-release-year"
                    type="number"
                    min={1900}
                    max={2100}
                    value={values.releaseYear}
                    disabled={isReadOnly}
                    onChange={(e) => updateField('releaseYear', e.target.value)}
                    placeholder="2024"
                  />
                  {fieldErrors['releaseYear'] ? (
                    <p className="text-status-danger-ink text-xs">{fieldErrors['releaseYear']}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="text-espresso block text-xs font-medium">Seasons</span>
                  <div className="flex flex-wrap gap-1.5">
                    {SeasonEnum.options.map((season) => {
                      const selected = values.seasons.includes(season);
                      return (
                        <button
                          key={season}
                          type="button"
                          disabled={isReadOnly}
                          aria-pressed={selected}
                          onClick={() => toggleMultiOption(values.seasons, season, 'seasons')}
                          className={cn(
                            'cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60',
                            selected
                              ? 'border-btn-blue bg-btn-blue text-white'
                              : 'border-strong bg-paper text-walnut hover:text-espresso',
                          )}
                        >
                          {season}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-espresso block text-xs font-medium">Occasions</span>
                  <div className="flex flex-wrap gap-1.5">
                    {OccasionEnum.options.map((occasion) => {
                      const selected = values.occasions.includes(occasion);
                      return (
                        <button
                          key={occasion}
                          type="button"
                          disabled={isReadOnly}
                          aria-pressed={selected}
                          onClick={() => toggleMultiOption(values.occasions, occasion, 'occasions')}
                          className={cn(
                            'cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60',
                            selected
                              ? 'border-btn-blue bg-btn-blue text-white'
                              : 'border-strong bg-paper text-walnut hover:text-espresso',
                          )}
                        >
                          {occasion}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Bottom-Right Action Buttons matching screen-1.jpg: Clear All (Gray/Outline), Save (Purple), Next (Blue) */}
        {!isReadOnly ? (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={savingIntent !== null}
              onClick={handleClearAll}
            >
              Clear All
            </Button>
            <Button type="submit" variant="save" size="lg" disabled={savingIntent !== null}>
              {savingIntent === 'save' ? 'Saving...' : 'Save'}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={savingIntent !== null}
              onClick={() => void handleSubmit('next')}
            >
              {savingIntent === 'next' ? 'Saving...' : 'Next'}
            </Button>
          </div>
        ) : null}
      </form>

      <QuickBrandDialog
        isOpen={brandDialogOpen}
        onClose={() => setBrandDialogOpen(false)}
        onCreated={(created) => {
          setExtraBrands((prev) => [...prev, created]);
          updateField('brandId', created.id);
          void queryClient.invalidateQueries({ queryKey: ['admin', 'brands'] });
        }}
      />
    </div>
  );
}
