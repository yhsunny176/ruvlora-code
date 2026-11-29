'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Image as ImageIcon, Link as LinkIcon, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { MediaPickerModal } from '@/components/media/media-picker-modal';
import { uploadAdminMediaAsset, type AdminMediaAsset } from '@/lib/admin-media-client';
import {
  createBrand,
  slugifyText,
  updateBrand,
  type AdminBrandRecord,
} from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';
import { BRAND_CATEGORY_LABELS } from '@/lib/brand-category';
import { BrandCategoryEnum, type BrandCategory } from '@ruvlora/shared';

export interface BrandFormModalProps {
  isOpen: boolean;
  initialBrand?: AdminBrandRecord | null;
  onClose: () => void;
  onSaved: (brand: AdminBrandRecord) => void;
}

export function BrandFormModal({
  isOpen,
  initialBrand,
  onClose,
  onSaved,
}: BrandFormModalProps): React.JSX.Element | null {
  const queryClient = useQueryClient();
  const isEditMode = Boolean(initialBrand);

  const [name, setName] = React.useState(() => initialBrand?.name ?? '');
  const [slug, setSlug] = React.useState(() => initialBrand?.slug ?? '');
  const [slugLocked, setSlugLocked] = React.useState(() => Boolean(initialBrand));
  const [logoUrl, setLogoUrl] = React.useState(() => initialBrand?.logoUrl ?? '');
  const [countryOfOrigin, setCountryOfOrigin] = React.useState(
    () => initialBrand?.countryOfOrigin ?? '',
  );
  const [category, setCategory] = React.useState<BrandCategory | ''>(
    () => initialBrand?.category ?? '',
  );
  const [description, setDescription] = React.useState(() => initialBrand?.description ?? '');
  const [isActive, setIsActive] = React.useState(() => initialBrand?.isActive ?? true);

  const [showUrlInput, setShowUrlInput] = React.useState(false);
  const [urlDraft, setUrlDraft] = React.useState('');
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const nameRef = React.useRef<HTMLInputElement>(null);
  const logoInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isOpen) {
      setName(initialBrand?.name ?? '');
      setSlug(initialBrand?.slug ?? '');
      setSlugLocked(Boolean(initialBrand));
      setLogoUrl(initialBrand?.logoUrl ?? '');
      setCountryOfOrigin(initialBrand?.countryOfOrigin ?? '');
      setCategory(initialBrand?.category ?? '');
      setDescription(initialBrand?.description ?? '');
      setIsActive(initialBrand?.isActive ?? true);
      setShowUrlInput(false);
      setUrlDraft('');
      setError(null);
      setTimeout(() => nameRef.current?.focus(), 20);
    }
  }, [isOpen, initialBrand]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !pickerOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, pickerOpen, onClose]);

  if (!isOpen) return null;

  const handleNameChange = (nextName: string): void => {
    setName(nextName);
    if (!slugLocked) {
      setSlug(slugifyText(nextName));
    }
  };

  const handleLogoUpload = async (files: FileList | null): Promise<void> => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    setIsUploadingLogo(true);
    try {
      const uploaded = await uploadAdminMediaAsset(file, {
        folder: 'brands',
        assetRole: 'general',
        altText: name.trim() ? `${name.trim()} logo` : undefined,
        tags: [name.trim(), slug.trim(), 'brand-logo'].filter(Boolean),
      });
      setLogoUrl(uploaded.fullUrl || uploaded.cardUrl);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Logo upload failed. Allowed: SVG, PNG, WebP, JPG, AVIF up to 10 MB.',
      );
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleGallerySelect = (assets: AdminMediaAsset[]): void => {
    const chosen = assets[0];
    if (!chosen) return;
    setLogoUrl(chosen.fullUrl || chosen.cardUrl);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    if (trimmedName.length < 2) {
      setError('Brand name must be at least 2 characters.');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmedSlug)) {
      setError('Slug must be lowercase kebab-case (e.g. french-avenue).');
      return;
    }

    const trimmedLogo = logoUrl.trim();
    if (trimmedLogo && !/^https?:\/\/.+/i.test(trimmedLogo)) {
      setError('Brand logo URL must be a valid http(s) URL.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: trimmedName,
        slug: trimmedSlug,
        logoUrl: trimmedLogo || null,
        countryOfOrigin: countryOfOrigin.trim() || null,
        category: category || null,
        description: description.trim() || null,
        isActive,
      };
      const saved = initialBrand
        ? await updateBrand(initialBrand.id, payload)
        : await createBrand(payload);
      onSaved(saved);
      toast.success(initialBrand ? 'Brand updated.' : 'Brand created.');
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Unable to save brand. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="bg-espresso/50 fixed inset-0" aria-hidden="true" onClick={onClose} />
      <div className="border-strong bg-paper shadow-popover relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border">
        <div className="border-ledger bg-linen flex items-center justify-between border-b px-5 py-3.5">
          <div>
            <h2 id="brand-form-modal-title" className="text-espresso text-base font-semibold">
              {isEditMode ? `Edit Brand — ${initialBrand?.name}` : 'Add Fragrance House / Brand'}
            </h2>
            <p className="text-walnut text-xs">
              Active brands with a logo appear automatically in the storefront homepage marquee.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close brand modal"
            onClick={onClose}
            className="text-walnut hover:bg-paper hover:text-espresso inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
          {error ? (
            <div
              role="alert"
              className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3 py-2 text-xs font-medium"
            >
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="brand-name-input" required>
                Brand Name
              </Label>
              <Input
                ref={nameRef}
                id="brand-name-input"
                placeholder="e.g. French Avenue"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="brand-slug-input" required>
                URL Slug
              </Label>
              <Input
                id="brand-slug-input"
                placeholder="e.g. french-avenue"
                value={slug}
                onChange={(e) => {
                  setSlugLocked(true);
                  setSlug(e.target.value.toLowerCase());
                }}
                className="font-mono text-xs"
              />
            </div>
          </div>

          {/* Brand Logo + Live Storefront Marquee Preview */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label>Brand Logo (Storefront Marquee)</Label>
              <span className="text-walnut text-xs">Transparent SVG or PNG recommended</span>
            </div>

            <div className="border-strong space-y-3 rounded-lg border border-dashed p-4">
              {logoUrl ? (
                <div className="space-y-3">
                  <div className="bg-sidebar flex h-20 items-center justify-center rounded-md px-6">
                    <img
                      src={logoUrl}
                      alt={name ? `${name} marquee preview` : 'Brand logo preview'}
                      className="max-h-12 max-w-[180px] object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className="text-walnut max-w-xs truncate font-mono text-[11px]"
                      title={logoUrl}
                    >
                      {logoUrl}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isUploadingLogo}
                        onClick={() => setPickerOpen(true)}
                      >
                        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Gallery</span>
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={isUploadingLogo}
                        onClick={() => logoInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isUploadingLogo ? 'Uploading...' : 'Replace'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label="Remove brand logo"
                        onClick={() => setLogoUrl('')}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2.5 py-2 text-center">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isUploadingLogo}
                      onClick={() => setPickerOpen(true)}
                    >
                      <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Select From Gallery</span>
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={isUploadingLogo}
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isUploadingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                    </Button>
                  </div>

                  {showUrlInput ? (
                    <div className="flex w-full max-w-md items-center gap-2 pt-1">
                      <Input
                        aria-label="Brand logo URL"
                        placeholder="Paste logo URL (https://...)"
                        value={urlDraft}
                        onChange={(e) => setUrlDraft(e.target.value)}
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (urlDraft.trim()) {
                            setLogoUrl(urlDraft.trim());
                            setUrlDraft('');
                            setShowUrlInput(false);
                          }
                        }}
                      >
                        Attach
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowUrlInput(true)}
                      className="text-walnut hover:text-espresso inline-flex cursor-pointer items-center gap-1 text-xs"
                    >
                      <LinkIcon className="h-3 w-3" aria-hidden="true" />
                      <span>Or paste logo URL</span>
                    </button>
                  )}
                </div>
              )}

              <input
                ref={logoInputRef}
                type="file"
                accept="image/svg+xml,image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => {
                  void handleLogoUpload(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="brand-category-select">Shop Category</Label>
              <Select
                id="brand-category-select"
                value={category}
                aria-describedby="brand-category-help"
                onChange={(e) => setCategory(e.target.value as BrandCategory | '')}
              >
                <option value="">Not set</option>
                {BrandCategoryEnum.options.map((value) => (
                  <option key={value} value={value}>
                    {BRAND_CATEGORY_LABELS[value]}
                  </option>
                ))}
              </Select>
              <p id="brand-category-help" className="text-walnut text-xs">
                Drives the Category filter on the storefront shop.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="brand-country-input">Country of Origin (Optional)</Label>
              <Input
                id="brand-country-input"
                placeholder="e.g. United Arab Emirates / France"
                value={countryOfOrigin}
                onChange={(e) => setCountryOfOrigin(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="brand-description-input">Brand Story / Description (Optional)</Label>
            <Textarea
              id="brand-description-input"
              rows={2}
              placeholder="Brief fragrance house overview..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="border-ledger bg-linen/40 rounded-md border p-3">
            <Switch
              id="brand-active-switch"
              checked={isActive}
              onCheckedChange={setIsActive}
              label="Active on Storefront"
              description="Show this brand in the storefront homepage logo marquee and catalog filters."
            />
          </div>

          <div className="border-ledger flex items-center justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" size="md" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isSubmitting || isUploadingLogo}
            >
              {isSubmitting ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Brand'}
            </Button>
          </div>
        </form>
      </div>

      <MediaPickerModal
        isOpen={pickerOpen}
        mode="single"
        folder="brands"
        preferredRole="general"
        productContext={{ name, slug }}
        alreadySelectedUrls={logoUrl ? [logoUrl] : []}
        onClose={() => setPickerOpen(false)}
        onConfirm={handleGallerySelect}
      />
    </div>
  );
}
