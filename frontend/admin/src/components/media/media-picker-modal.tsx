'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Image as ImageIcon, Search, Sparkles, Upload, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  extractProductMatchKeywords,
  getMediaRoleLabel,
  listAdminMedia,
  scoreMediaAssetMatch,
  uploadAdminMediaAsset,
  type AdminMediaAsset,
  type AdminMediaAssetRole,
  type AdminMediaFolder,
  type ProductMatchContext,
} from '@/lib/admin-media-client';
import { ApiError } from '@/lib/query-client';
import { cn } from '@/lib/utils';

export interface MediaPickerModalProps {
  isOpen: boolean;
  mode: 'single' | 'multiple';
  folder?: AdminMediaFolder | undefined;
  preferredRole?: AdminMediaAssetRole | undefined;
  productContext?: ProductMatchContext | undefined;
  alreadySelectedUrls?: string[] | undefined;
  onClose: () => void;
  onConfirm: (assets: AdminMediaAsset[]) => void;
}

type PickerTab = 'suggested' | 'role' | 'folder' | 'all';

export function MediaPickerModal({
  isOpen,
  mode,
  folder = 'products',
  preferredRole = 'gallery',
  productContext,
  alreadySelectedUrls = [],
  onClose,
  onConfirm,
}: MediaPickerModalProps): React.JSX.Element | null {
  const queryClient = useQueryClient();

  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<PickerTab>('role');
  const [hasUserPickedTab, setHasUserPickedTab] = React.useState(false);
  const [selectedAssets, setSelectedAssets] = React.useState<AdminMediaAsset[]>([]);
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const uploadInputRef = React.useRef<HTMLInputElement>(null);

  const keywords = React.useMemo(
    () => extractProductMatchKeywords(productContext),
    [productContext],
  );

  const attachedSet = React.useMemo(
    () => new Set(alreadySelectedUrls.map((u) => u.trim()).filter(Boolean)),
    [alreadySelectedUrls],
  );

  React.useEffect(() => {
    if (isOpen) {
      setSearch('');
      setDebouncedSearch('');
      setSelectedAssets([]);
      setHasUserPickedTab(false);
      setUploadError(null);
      setActiveTab('role');
    }
  }, [isOpen]);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const queryFolder = activeTab === 'all' ? 'all' : folder;
  const queryRole = activeTab === 'role' ? preferredRole : 'all';

  const mediaQuery = useQuery({
    queryKey: [
      'admin',
      'media',
      'picker',
      { search: debouncedSearch, folder: queryFolder, assetRole: queryRole },
    ],
    queryFn: () =>
      listAdminMedia({
        search: debouncedSearch,
        folder: queryFolder,
        assetRole: queryRole,
        page: 1,
        limit: 60,
      }),
    enabled: isOpen,
  });

  const allItems = React.useMemo(() => mediaQuery.data?.data ?? [], [mediaQuery.data]);

  const scoredItems = React.useMemo(() => {
    return allItems.map((asset) => {
      const keywordScore = scoreMediaAssetMatch(asset, keywords);
      const roleBoost = asset.assetRole === preferredRole ? 1 : 0;
      return {
        asset,
        keywordScore,
        totalScore: keywordScore * 10 + roleBoost,
      };
    });
  }, [allItems, keywords, preferredRole]);

  const suggestedItems = React.useMemo(() => {
    return scoredItems
      .filter((entry) => entry.keywordScore > 0)
      .sort((a, b) => b.totalScore - a.totalScore)
      .map((entry) => entry.asset);
  }, [scoredItems]);

  React.useEffect(() => {
    if (!isOpen || hasUserPickedTab || mediaQuery.isLoading) return;
    if (suggestedItems.length > 0) {
      setActiveTab('suggested');
    } else {
      setActiveTab('role');
    }
  }, [isOpen, hasUserPickedTab, mediaQuery.isLoading, suggestedItems.length]);

  if (!isOpen) return null;

  const displayedItems: AdminMediaAsset[] =
    activeTab === 'suggested'
      ? suggestedItems
      : [...scoredItems].sort((a, b) => b.totalScore - a.totalScore).map((entry) => entry.asset);

  const toggleSelect = (asset: AdminMediaAsset): void => {
    if (mode === 'single') {
      setSelectedAssets([asset]);
      return;
    }
    setSelectedAssets((prev) => {
      const exists = prev.some((item) => item.id === asset.id);
      if (exists) {
        return prev.filter((item) => item.id !== asset.id);
      }
      return [...prev, asset];
    });
  };

  const handleInlineUpload = async (files: FileList | null): Promise<void> => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setIsUploading(true);

    const autoTags = [productContext?.name, productContext?.slug, productContext?.brandName]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim());

    try {
      const uploaded: AdminMediaAsset[] = [];
      const filesToUpload = mode === 'single' ? [files[0]!] : Array.from(files);
      for (const file of filesToUpload) {
        const created = await uploadAdminMediaAsset(file, {
          folder,
          assetRole: preferredRole,
          altText: productContext?.name?.trim() || undefined,
          tags: autoTags,
        });
        uploaded.push(created);
      }

      await queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
      if (mode === 'single' && uploaded[0]) {
        setSelectedAssets([uploaded[0]]);
      } else {
        setSelectedAssets((prev) => [...prev, ...uploaded]);
      }
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? err.message
          : 'Failed to upload image. Verify R2 configuration and file size.',
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirm = (): void => {
    if (selectedAssets.length === 0) return;
    onConfirm(selectedAssets);
    onClose();
  };

  const roleTabLabel =
    preferredRole === 'thumbnail'
      ? 'Product Thumbnails'
      : preferredRole === 'general'
        ? folder === 'brands'
          ? 'Brand Logos'
          : 'General Assets'
        : 'Product Details';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-picker-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="bg-espresso/50 fixed inset-0" aria-hidden="true" onClick={onClose} />
      <div className="border-strong bg-paper shadow-popover relative z-10 flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border">
        {/* Header */}
        <div className="border-ledger bg-linen flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
          <div>
            <h2 id="media-picker-title" className="text-espresso text-base font-semibold">
              {mode === 'single'
                ? 'Select Product Thumbnail from Gallery'
                : 'Select Product Details Images'}
            </h2>
            {productContext?.name ? (
              <p className="text-walnut text-xs">
                Matching assets for <span className="font-semibold">{productContext.name}</span>
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isUploading}
              onClick={() => uploadInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isUploading
                  ? 'Uploading...'
                  : preferredRole === 'thumbnail'
                    ? 'Upload Thumbnail'
                    : 'Upload Details Image'}
              </span>
            </Button>
            <button
              type="button"
              aria-label="Close media gallery picker"
              onClick={onClose}
              className="text-walnut hover:bg-paper hover:text-espresso inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <input
            ref={uploadInputRef}
            type="file"
            multiple={mode === 'multiple'}
            accept={
              folder === 'brands'
                ? 'image/svg+xml,image/jpeg,image/png,image/webp,image/avif'
                : 'image/jpeg,image/png,image/webp,image/avif'
            }
            className="hidden"
            onChange={(e) => {
              void handleInlineUpload(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {/* Filter & Search Toolbar */}
        <div className="border-ledger bg-paper flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <div className="bg-linen inline-flex flex-wrap rounded-md p-0.5">
            {keywords.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setHasUserPickedTab(true);
                  setActiveTab('suggested');
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs transition-colors duration-150',
                  activeTab === 'suggested'
                    ? 'bg-elevated text-espresso shadow-sheet font-semibold'
                    : 'text-walnut hover:text-espresso font-medium',
                )}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Suggested ({suggestedItems.length})</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                setHasUserPickedTab(true);
                setActiveTab('role');
              }}
              className={cn(
                'cursor-pointer rounded-sm px-3 py-1.5 text-xs transition-colors duration-150',
                activeTab === 'role'
                  ? 'bg-elevated text-espresso shadow-sheet font-semibold'
                  : 'text-walnut hover:text-espresso font-medium',
              )}
            >
              {roleTabLabel}
            </button>

            <button
              type="button"
              onClick={() => {
                setHasUserPickedTab(true);
                setActiveTab('folder');
              }}
              className={cn(
                'cursor-pointer rounded-sm px-3 py-1.5 text-xs transition-colors duration-150',
                activeTab === 'folder'
                  ? 'bg-elevated text-espresso shadow-sheet font-semibold'
                  : 'text-walnut hover:text-espresso font-medium',
              )}
            >
              All Product Images
            </button>

            <button
              type="button"
              onClick={() => {
                setHasUserPickedTab(true);
                setActiveTab('all');
              }}
              className={cn(
                'cursor-pointer rounded-sm px-3 py-1.5 text-xs transition-colors duration-150',
                activeTab === 'all'
                  ? 'bg-elevated text-espresso shadow-sheet font-semibold'
                  : 'text-walnut hover:text-espresso font-medium',
              )}
            >
              All Folders
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="text-muted pointer-events-none absolute top-2.5 left-2.5 h-4 w-4" />
            <Input
              type="search"
              aria-label="Filter gallery images by title, filename, or tag"
              placeholder="Search image name, tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>

        {/* Body Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {uploadError ? (
            <div
              role="alert"
              className="border-status-danger-border bg-status-danger-bg text-status-danger-ink mb-4 rounded-md border px-3.5 py-2.5 text-xs font-medium"
            >
              {uploadError}
            </div>
          ) : null}

          {mediaQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="bg-linen aspect-square animate-pulse rounded-lg" />
              ))}
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <ImageIcon className="text-muted h-10 w-10" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-espresso text-sm font-semibold">
                  {activeTab === 'suggested'
                    ? 'No matching images found for this product yet'
                    : `No ${roleTabLabel.toLowerCase()} found in this view`}
                </p>
                <p className="text-walnut text-xs">
                  {activeTab === 'suggested' || activeTab === 'role'
                    ? 'Switch to All Product Images or upload a new image directly for this role.'
                    : 'Try another search keyword or upload a new image.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeTab === 'suggested' || activeTab === 'role' ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setHasUserPickedTab(true);
                      setActiveTab('folder');
                    }}
                  >
                    View All Product Images
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => uploadInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upload New</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {displayedItems.map((asset) => {
                const selectedIndex = selectedAssets.findIndex((s) => s.id === asset.id);
                const isSelected = selectedIndex !== -1;
                const isAttached = attachedSet.has(asset.fullUrl) || attachedSet.has(asset.cardUrl);
                const isSuggested = scoreMediaAssetMatch(asset, keywords) > 0;

                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => toggleSelect(asset)}
                    className={cn(
                      'bg-paper group flex cursor-pointer flex-col overflow-hidden rounded-lg border text-left transition-all duration-150',
                      isSelected
                        ? 'border-btn-blue ring-btn-blue ring-2'
                        : 'border-ledger hover:border-strong',
                    )}
                  >
                    <div className="bg-linen relative aspect-square w-full overflow-hidden">
                      <img
                        src={asset.cardUrl || asset.thumbnailUrl}
                        alt={asset.altText || asset.displayName}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-[1.03]"
                      />

                      {isSelected ? (
                        <span className="bg-btn-blue absolute top-2 right-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold text-white shadow-sm">
                          {mode === 'multiple' ? (
                            selectedIndex + 1
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </span>
                      ) : null}

                      <div className="absolute top-2 left-2 flex flex-col gap-1">
                        <Badge variant={asset.assetRole === 'thumbnail' ? 'shipped' : 'neutral'}>
                          {getMediaRoleLabel(asset.assetRole)}
                        </Badge>
                        {isSuggested ? <Badge variant="pending">Match</Badge> : null}
                        {isAttached ? <Badge variant="confirmed">Attached</Badge> : null}
                      </div>
                    </div>

                    <div className="space-y-0.5 p-2.5">
                      <p
                        className="text-espresso line-clamp-1 text-xs font-semibold"
                        title={asset.displayName}
                      >
                        {asset.displayName}
                      </p>
                      <p
                        className="text-muted truncate font-mono text-[11px]"
                        title={asset.fileName}
                      >
                        {asset.fileName}
                      </p>
                      <p className="text-walnut font-mono text-[10px]">
                        {asset.width}×{asset.height}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-ledger bg-linen flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
          <p className="text-walnut text-xs">
            {selectedAssets.length === 0
              ? mode === 'single'
                ? 'Click an image to select it as thumbnail.'
                : 'Click one or more images to add to the product details gallery.'
              : `${selectedAssets.length} image${selectedAssets.length > 1 ? 's' : ''} selected`}
          </p>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="md" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={selectedAssets.length === 0}
              onClick={handleConfirm}
            >
              {mode === 'single'
                ? 'Use Selected Thumbnail'
                : `Insert Selected (${selectedAssets.length})`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
