'use client';

import * as React from 'react';
import { Star, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  useProductWorkspace,
  type WorkspaceImageItem,
} from '@/components/products/product-workspace-provider';
import { uploadAdminMedia } from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';

export function TabMedia(): React.JSX.Element {
  const { state, isReadOnly, isSaving, savingIntent, updateState, saveDraft, goToTab } =
    useProductWorkspace();

  const [selectedVariantId, setSelectedVariantId] = React.useState('');
  const [thumbnailUrlDraft, setThumbnailUrlDraft] = React.useState('');
  const [galleryUrlDraft, setGalleryUrlDraft] = React.useState('');
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [uploadingTarget, setUploadingTarget] = React.useState<'thumbnail' | 'gallery' | null>(
    null,
  );

  const thumbInputRef = React.useRef<HTMLInputElement>(null);
  const galleryInputRef = React.useRef<HTMLInputElement>(null);

  const primaryImage = state.images.find((img) => img.isPrimary) ?? state.images[0];
  const galleryImages = state.images.filter((img) => img.localId !== primaryImage?.localId);
  const sharedAltText = primaryImage?.altText ?? '';

  const handleUploadFiles = async (
    files: FileList | null,
    target: 'thumbnail' | 'gallery',
  ): Promise<void> => {
    if (!files || files.length === 0 || isReadOnly) return;
    setUploadError(null);
    setUploadingTarget(target);

    try {
      const uploadedItems: WorkspaceImageItem[] = [];
      for (const file of Array.from(files)) {
        const result = await uploadAdminMedia(file, 'products');
        uploadedItems.push({
          localId: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          variantId: selectedVariantId,
          imageUrl: result.fullUrl || result.cardUrl,
          altText: sharedAltText || state.name || 'Ruvlora perfume bottle',
          sortOrder: state.images.length + uploadedItems.length,
          isPrimary: target === 'thumbnail' && uploadedItems.length === 0,
        });
      }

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
          : 'Upload failed. You can also attach a valid image URL below.',
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const attachUrl = (url: string, target: 'thumbnail' | 'gallery'): void => {
    const trimmed = url.trim();
    if (!trimmed || isReadOnly) return;
    setUploadError(null);

    const newItem: WorkspaceImageItem = {
      localId: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      variantId: selectedVariantId,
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

    if (target === 'thumbnail') setThumbnailUrlDraft('');
    else setGalleryUrlDraft('');
  };

  const setAsPrimary = (localId: string): void => {
    if (isReadOnly) return;
    updateState((prev) => ({
      ...prev,
      images: prev.images.map((img) => ({ ...img, isPrimary: img.localId === localId })),
    }));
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
          <Label htmlFor="media-variant-select">Select Variant (Optional)</Label>
          <Select
            id="media-variant-select"
            disabled={isReadOnly}
            value={selectedVariantId}
            onChange={(e) => setSelectedVariantId(e.target.value)}
          >
            <option value="">All Variants (Default)</option>
            {state.variants
              .filter((v) => Boolean(v.id))
              .map((variant) => (
                <option key={variant.localId} value={variant.id}>
                  {variant.variantName} ({variant.sku})
                </option>
              ))}
          </Select>
        </div>

        {/* Thumbnail Image* */}
        <div className="space-y-2">
          <Label required>Thumbnail Image</Label>
          <div className="border-strong rounded-lg border border-dashed p-6">
            {primaryImage ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={primaryImage.imageUrl}
                    alt={primaryImage.altText || 'Primary thumbnail'}
                    className="border-ledger bg-linen h-20 w-20 rounded-md border object-cover"
                  />
                  <div className="space-y-1">
                    <span className="bg-status-info-bg text-status-info-ink inline-block rounded-xs px-2 py-0.5 text-[11px] font-medium">
                      Primary Thumbnail
                    </span>
                    <p className="text-walnut max-w-md truncate font-mono text-xs">
                      {primaryImage.imageUrl}
                    </p>
                  </div>
                </div>

                {!isReadOnly ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={uploadingTarget !== null}
                      onClick={() => thumbInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replace</span>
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
              <div className="flex flex-col items-center justify-center gap-3 py-4 text-center">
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
                {!isReadOnly ? (
                  <div className="flex w-full max-w-md items-center gap-2">
                    <Input
                      aria-label="Thumbnail image URL"
                      placeholder="Or paste CDN / local image URL (/products/...)"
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

        {/* Gallery Image */}
        <div className="space-y-2">
          <Label>Gallery Image (Optional)</Label>
          <div className="border-strong space-y-4 rounded-lg border border-dashed p-6">
            <div className="flex flex-col items-center justify-center gap-3 py-2 text-center">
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
              {!isReadOnly ? (
                <div className="flex w-full max-w-md items-center gap-2">
                  <Input
                    aria-label="Gallery image URL"
                    placeholder="Or paste additional gallery image URL"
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
              ) : null}
            </div>

            {galleryImages.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {galleryImages.map((img) => (
                  <div
                    key={img.localId}
                    className="border-ledger bg-linen/40 space-y-2 rounded-md border p-2"
                  >
                    <img
                      src={img.imageUrl}
                      alt={img.altText || 'Gallery image'}
                      className="h-24 w-full rounded-sm object-cover"
                    />
                    {!isReadOnly ? (
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setAsPrimary(img.localId)}
                          className="text-btn-blue inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium hover:underline"
                        >
                          <Star className="h-3 w-3" aria-hidden="true" />
                          <span>Set Primary</span>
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

        {/* Image Alt Text* */}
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
    </div>
  );
}
