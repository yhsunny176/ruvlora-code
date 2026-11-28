'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Link as LinkIcon,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { MediaPickerModal } from '@/components/media/media-picker-modal';
import {
  getAllVariants,
  useProductWorkspace,
  type WorkspaceImageItem,
} from '@/components/products/product-workspace-provider';
import { extractFilenameFromUrl, type AdminMediaAsset } from '@/lib/admin-media-client';
import { getVariantTypeShortLabel } from '@/components/products/variants/variant-types';
import { listBrands, uploadAdminMedia } from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';
import { cn } from '@/lib/utils';

export function TabMedia(): React.JSX.Element {
  const queryClient = useQueryClient();
  const { state, isReadOnly, isSaving, savingIntent, updateState, saveDraft, goToTab } =
    useProductWorkspace();

  const [selectedVariantKey, setSelectedVariantKey] = React.useState('');
  const [thumbnailUrlDraft, setThumbnailUrlDraft] = React.useState('');
  const [galleryUrlDraft, setGalleryUrlDraft] = React.useState('');
  const [showThumbUrlInput, setShowThumbUrlInput] = React.useState(false);
  const [showGalleryUrlInput, setShowGalleryUrlInput] = React.useState(false);
  const [pickerTarget, setPickerTarget] = React.useState<'thumbnail' | 'gallery' | null>(null);
  const [dragOverTarget, setDragOverTarget] = React.useState<'thumbnail' | 'gallery' | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [uploadingTarget, setUploadingTarget] = React.useState<'thumbnail' | 'gallery' | null>(
    null,
  );

  const thumbInputRef = React.useRef<HTMLInputElement>(null);
  const galleryInputRef = React.useRef<HTMLInputElement>(null);

  const brandsQuery = useQuery({
    queryKey: ['admin', 'brands'],
    queryFn: listBrands,
    staleTime: 60_000,
  });

  const currentBrandName = React.useMemo(() => {
    if (!state.brandId || !brandsQuery.data) return undefined;
    return brandsQuery.data.find((b) => b.id === state.brandId)?.name;
  }, [state.brandId, brandsQuery.data]);

  const productContext = React.useMemo(
    () => ({
      name: state.name,
      slug: state.slug,
      brandName: currentBrandName,
      skuPrefix: state.skuPrefix,
    }),
    [state.name, state.slug, currentBrandName, state.skuPrefix],
  );

  const allVariants = React.useMemo(() => getAllVariants(state), [state]);

  const primaryImage = state.images.find((img) => img.isPrimary) ?? state.images[0];
  const galleryImages = state.images.filter((img) => img.localId !== primaryImage?.localId);
  const sharedAltText = primaryImage?.altText ?? '';

  const selectedVariantObj = React.useMemo(() => {
    if (!selectedVariantKey) return undefined;
    return allVariants.find((v) => (v.id || v.localId) === selectedVariantKey);
  }, [selectedVariantKey, allVariants]);

  const variantLabelMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const variant of allVariants) {
      const label = `${getVariantTypeShortLabel(variant.variantType)} · ${variant.volumeMl} ml`;
      if (variant.id) {
        map.set(variant.id, label);
      }
      if (variant.sku) {
        map.set(variant.sku, label);
      }
    }
    return map;
  }, [allVariants]);

  const handleUploadFiles = async (
    files: FileList | null,
    target: 'thumbnail' | 'gallery',
  ): Promise<void> => {
    if (!files || files.length === 0 || isReadOnly) return;
    setUploadError(null);
    setUploadingTarget(target);

    const autoTags = [state.name, state.slug, currentBrandName]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim());

    try {
      const filesToProcess = target === 'thumbnail' ? [files[0]!] : Array.from(files);
      const uploadedItems: WorkspaceImageItem[] = [];
      for (const file of filesToProcess) {
        const result = await uploadAdminMedia(file, 'products', {
          assetRole: target === 'thumbnail' ? 'thumbnail' : 'gallery',
          altText: sharedAltText || state.name || undefined,
          tags: autoTags,
        });
        uploadedItems.push({
          localId: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          variantId: selectedVariantObj?.id ?? '',
          variantSku: selectedVariantObj?.sku,
          imageUrl: result.fullUrl || result.cardUrl,
          altText: sharedAltText || result.altText || state.name || 'Ruvlora perfume bottle',
          sortOrder: state.images.length + uploadedItems.length,
          isPrimary: target === 'thumbnail' && uploadedItems.length === 0,
        });
      }

      await queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });

      updateState((prev) => {
        if (target === 'thumbnail' && uploadedItems[0]) {
          const cleared = prev.images.map((img) => ({ ...img, isPrimary: false }));
          return { ...prev, images: [uploadedItems[0], ...cleared] };
        }
        return {
          ...prev,
          images: [
            ...prev.images,
            ...uploadedItems.map((item, idx) => ({
              ...item,
              isPrimary: prev.images.length === 0 && idx === 0,
            })),
          ],
        };
      });
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? err.message
          : 'Upload failed. Verify Cloudflare R2 configuration or attach an image URL.',
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleGallerySelect = (assets: AdminMediaAsset[]): void => {
    if (assets.length === 0 || isReadOnly || !pickerTarget) return;
    setUploadError(null);

    const target = pickerTarget;
    updateState((prev) => {
      const existingUrls = new Set(prev.images.map((img) => img.imageUrl));
      const newItems: WorkspaceImageItem[] = [];

      for (const asset of assets) {
        const chosenUrl = asset.fullUrl || asset.cardUrl;
        if (target === 'gallery' && existingUrls.has(chosenUrl)) {
          continue;
        }
        newItems.push({
          localId: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          variantId: selectedVariantObj?.id ?? '',
          variantSku: selectedVariantObj?.sku,
          imageUrl: chosenUrl,
          altText: sharedAltText || asset.altText || state.name || asset.displayName,
          sortOrder: prev.images.length + newItems.length,
          isPrimary: target === 'thumbnail' && newItems.length === 0,
        });
      }

      if (target === 'thumbnail' && newItems[0]) {
        const cleared = prev.images.map((img) => ({ ...img, isPrimary: false }));
        return { ...prev, images: [newItems[0], ...cleared] };
      }

      return {
        ...prev,
        images: [
          ...prev.images,
          ...newItems.map((item, idx) => ({
            ...item,
            isPrimary: prev.images.length === 0 && idx === 0,
          })),
        ],
      };
    });
  };

  const attachUrl = (url: string, target: 'thumbnail' | 'gallery'): void => {
    const trimmed = url.trim();
    if (!trimmed || isReadOnly) return;
    setUploadError(null);

    const newItem: WorkspaceImageItem = {
      localId: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      variantId: selectedVariantObj?.id ?? '',
      variantSku: selectedVariantObj?.sku,
      imageUrl: trimmed,
      altText: sharedAltText || state.name || 'Ruvlora perfume bottle',
      sortOrder: state.images.length,
      isPrimary: target === 'thumbnail' || state.images.length === 0,
    };

    updateState((prev) => {
      if (target === 'thumbnail') {
        const cleared = prev.images.map((img) => ({ ...img, isPrimary: false }));
        return { ...prev, images: [newItem, ...cleared] };
      }
      return { ...prev, images: [...prev.images, newItem] };
    });

    if (target === 'thumbnail') {
      setThumbnailUrlDraft('');
      setShowThumbUrlInput(false);
    } else {
      setGalleryUrlDraft('');
      setShowGalleryUrlInput(false);
    }
  };

  const setAsPrimary = (localId: string): void => {
    if (isReadOnly) return;
    updateState((prev) => ({
      ...prev,
      images: prev.images.map((img) => ({ ...img, isPrimary: img.localId === localId })),
    }));
  };

  const moveGalleryImage = (localId: string, direction: -1 | 1): void => {
    if (isReadOnly) return;
    updateState((prev) => {
      const primary = prev.images.find((img) => img.isPrimary) ?? prev.images[0];
      const gallery = prev.images.filter((img) => img.localId !== primary?.localId);
      const index = gallery.findIndex((img) => img.localId === localId);
      const targetIndex = index + direction;
      if (index < 0 || targetIndex < 0 || targetIndex >= gallery.length) {
        return prev;
      }
      const nextGallery = [...gallery];
      const [moved] = nextGallery.splice(index, 1);
      nextGallery.splice(targetIndex, 0, moved!);
      return {
        ...prev,
        images: primary ? [primary, ...nextGallery] : nextGallery,
      };
    });
  };

  const removeImage = (localId: string): void => {
    if (isReadOnly) return;
    updateState((prev) => {
      const remaining = prev.images.filter((img) => img.localId !== localId);
      if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
        remaining[0] = { ...remaining[0]!, isPrimary: true };
      }
      return { ...prev, images: remaining };
    });
  };

  const updateAltText = (nextAlt: string): void => {
    updateState((prev) => ({
      ...prev,
      images: prev.images.map((img) => ({ ...img, altText: nextAlt })),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="border-ledger bg-paper space-y-6 rounded-xl border p-6 sm:p-8">
        <h2 className="text-espresso text-lg font-semibold">Media</h2>

        {uploadError ? (
          <div
            role="alert"
            className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3.5 py-2.5 text-xs font-medium"
          >
            {uploadError}
          </div>
        ) : null}

        {/* Select Variant (matching screen04.jpg) */}
        <div className="space-y-1.5">
          <Label htmlFor="media-variant-select">Select Variant</Label>
          <Select
            id="media-variant-select"
            disabled={isReadOnly}
            value={selectedVariantKey}
            onChange={(e) => setSelectedVariantKey(e.target.value)}
          >
            <option value="">All Variants (Default)</option>
            {allVariants.map((variant) => (
              <option key={variant.localId} value={variant.id || variant.localId}>
                {variant.variantName} ({variant.sku})
              </option>
            ))}
          </Select>
        </div>

        {/* Thumbnail Image* (matching screen04.jpg) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Label required>Thumbnail Image</Label>
            <span className="text-walnut text-xs">
              Shown on storefront product cards &amp; catalog listings
            </span>
          </div>
          <div
            onDragOver={(e) => {
              if (isReadOnly) return;
              e.preventDefault();
              setDragOverTarget('thumbnail');
            }}
            onDragLeave={() => setDragOverTarget(null)}
            onDrop={(e) => {
              if (isReadOnly) return;
              e.preventDefault();
              setDragOverTarget(null);
              void handleUploadFiles(e.dataTransfer.files, 'thumbnail');
            }}
            className={cn(
              'rounded-lg border border-dashed p-6 transition-colors duration-150',
              dragOverTarget === 'thumbnail' ? 'border-btn-blue bg-amber-wash/50' : 'border-strong',
            )}
          >
            {primaryImage ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={primaryImage.imageUrl}
                    alt={primaryImage.altText || 'Primary thumbnail'}
                    className="border-ledger bg-linen h-24 w-24 rounded-md border object-cover"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="shipped">Primary Thumbnail</Badge>
                      {variantLabelMap.get(
                        primaryImage.variantId || primaryImage.variantSku || '',
                      ) ? (
                        <Badge variant="neutral">
                          {variantLabelMap.get(
                            primaryImage.variantId || primaryImage.variantSku || '',
                          )}
                        </Badge>
                      ) : null}
                    </div>
                    <p
                      className="text-espresso max-w-md truncate text-xs font-semibold"
                      title={primaryImage.imageUrl}
                    >
                      {extractFilenameFromUrl(primaryImage.imageUrl)}
                    </p>
                    <p className="text-walnut max-w-md truncate font-mono text-[11px]">
                      {primaryImage.imageUrl}
                    </p>
                  </div>
                </div>

                {!isReadOnly ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={uploadingTarget !== null}
                      onClick={() => setPickerTarget('thumbnail')}
                    >
                      <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Select From Gallery</span>
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={uploadingTarget !== null}
                      onClick={() => thumbInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{uploadingTarget === 'thumbnail' ? 'Uploading...' : 'Replace'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeImage(primaryImage.localId)}
                    >
                      Remove
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-5 text-center">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={isReadOnly || uploadingTarget !== null}
                    onClick={() => setPickerTarget('thumbnail')}
                  >
                    <ImageIcon className="h-4 w-4" aria-hidden="true" />
                    <span>Select From Gallery</span>
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    disabled={isReadOnly || uploadingTarget !== null}
                    onClick={() => thumbInputRef.current?.click()}
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>{uploadingTarget === 'thumbnail' ? 'Uploading...' : 'Upload'}</span>
                  </Button>
                </div>

                {!isReadOnly ? (
                  showThumbUrlInput ? (
                    <div className="flex w-full max-w-md items-center gap-2">
                      <Input
                        aria-label="Thumbnail image URL"
                        placeholder="Paste CDN / image URL (https://...)"
                        value={thumbnailUrlDraft}
                        onChange={(e) => setThumbnailUrlDraft(e.target.value)}
                        className="h-9 text-xs"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => attachUrl(thumbnailUrlDraft, 'thumbnail')}
                      >
                        Attach
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowThumbUrlInput(true)}
                      className="text-walnut hover:text-espresso inline-flex cursor-pointer items-center gap-1 text-xs"
                    >
                      <LinkIcon className="h-3 w-3" aria-hidden="true" />
                      <span>Drag &amp; drop an image here, or paste URL</span>
                    </button>
                  )
                ) : null}
              </div>
            )}

            <input
              ref={thumbInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                void handleUploadFiles(e.target.files, 'thumbnail');
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Gallery Image* (matching screen04.jpg) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Label>Gallery Image</Label>
            <span className="text-walnut text-xs">
              Shown in the product details page image carousel
            </span>
          </div>
          <div
            onDragOver={(e) => {
              if (isReadOnly) return;
              e.preventDefault();
              setDragOverTarget('gallery');
            }}
            onDragLeave={() => setDragOverTarget(null)}
            onDrop={(e) => {
              if (isReadOnly) return;
              e.preventDefault();
              setDragOverTarget(null);
              void handleUploadFiles(e.dataTransfer.files, 'gallery');
            }}
            className={cn(
              'space-y-4 rounded-lg border border-dashed p-6 transition-colors duration-150',
              dragOverTarget === 'gallery' ? 'border-btn-blue bg-amber-wash/50' : 'border-strong',
            )}
          >
            <div className="flex flex-col items-center justify-center gap-3 py-4 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={isReadOnly || uploadingTarget !== null}
                  onClick={() => setPickerTarget('gallery')}
                >
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Select From Gallery</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={isReadOnly || uploadingTarget !== null}
                  onClick={() => galleryInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{uploadingTarget === 'gallery' ? 'Uploading...' : 'Upload'}</span>
                </Button>
              </div>

              {!isReadOnly ? (
                showGalleryUrlInput ? (
                  <div className="flex w-full max-w-md items-center gap-2">
                    <Input
                      aria-label="Gallery image URL"
                      placeholder="Paste additional gallery image URL"
                      value={galleryUrlDraft}
                      onChange={(e) => setGalleryUrlDraft(e.target.value)}
                      className="h-9 text-xs"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => attachUrl(galleryUrlDraft, 'gallery')}
                    >
                      Attach
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowGalleryUrlInput(true)}
                    className="text-walnut hover:text-espresso inline-flex cursor-pointer items-center gap-1 text-xs"
                  >
                    <LinkIcon className="h-3 w-3" aria-hidden="true" />
                    <span>Drag &amp; drop multiple images here, or paste URL</span>
                  </button>
                )
              ) : null}
            </div>

            {galleryImages.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {galleryImages.map((img, index) => (
                  <div
                    key={img.localId}
                    className="border-ledger bg-linen/40 flex flex-col justify-between space-y-2 rounded-md border p-2"
                  >
                    <div className="space-y-1.5">
                      <img
                        src={img.imageUrl}
                        alt={img.altText || 'Gallery image'}
                        className="h-28 w-full rounded-sm object-cover"
                      />
                      <div className="flex items-center justify-between gap-1">
                        <p
                          className="text-espresso truncate font-mono text-[11px]"
                          title={img.imageUrl}
                        >
                          {extractFilenameFromUrl(img.imageUrl)}
                        </p>
                        {variantLabelMap.get(img.variantId || img.variantSku || '') ? (
                          <Badge variant="neutral">
                            {variantLabelMap.get(img.variantId || img.variantSku || '')}
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    {!isReadOnly ? (
                      <div className="border-ledger flex items-center justify-between gap-1 border-t pt-1.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Move image left"
                            disabled={index === 0}
                            onClick={() => moveGalleryImage(img.localId, -1)}
                            className="text-walnut hover:text-espresso cursor-pointer disabled:opacity-30"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move image right"
                            disabled={index === galleryImages.length - 1}
                            onClick={() => moveGalleryImage(img.localId, 1)}
                            className="text-walnut hover:text-espresso cursor-pointer disabled:opacity-30"
                          >
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setAsPrimary(img.localId)}
                          className="text-btn-blue inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium hover:underline"
                        >
                          <Star className="h-3 w-3" aria-hidden="true" />
                          <span>Primary</span>
                        </button>

                        <button
                          type="button"
                          aria-label="Remove gallery image"
                          onClick={() => removeImage(img.localId)}
                          className="text-walnut hover:text-btn-red cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}

            <input
              ref={galleryInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                void handleUploadFiles(e.target.files, 'gallery');
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Image Alt Text* (matching screen04.jpg) */}
        <div className="space-y-1.5">
          <Label htmlFor="media-alt-text" required>
            Image Alt Text
          </Label>
          <Input
            id="media-alt-text"
            disabled={isReadOnly}
            value={sharedAltText}
            onChange={(e) => updateAltText(e.target.value)}
            placeholder="Alt Text (e.g. French Avenue Liquid Brun 100ml Eau de Parfum bottle)"
          />
        </div>
      </div>

      {/* Bottom Right Save (Purple) & Next (Blue) */}
      <div className="flex items-center justify-end gap-3">
        {!isReadOnly ? (
          <Button
            type="button"
            variant="save"
            size="lg"
            disabled={isSaving}
            onClick={() => void saveDraft()}
          >
            {savingIntent === 'draft' ? 'Saving...' : 'Save'}
          </Button>
        ) : null}
        <Button type="button" variant="primary" size="lg" onClick={() => goToTab('faq')}>
          Next
        </Button>
      </div>

      <MediaPickerModal
        isOpen={pickerTarget !== null}
        mode={pickerTarget === 'thumbnail' ? 'single' : 'multiple'}
        folder="products"
        preferredRole={pickerTarget === 'thumbnail' ? 'thumbnail' : 'gallery'}
        productContext={productContext}
        alreadySelectedUrls={state.images.map((img) => img.imageUrl)}
        onClose={() => setPickerTarget(null)}
        onConfirm={handleGallerySelect}
      />
    </div>
  );
}
