'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  Copy,
  Image as ImageIcon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  deleteAdminMediaAsset,
  formatFileSize,
  listAdminMedia,
  updateAdminMediaAsset,
  uploadAdminMediaAsset,
  type AdminMediaAsset,
  type AdminMediaFolder,
} from '@/lib/admin-media-client';
import { ApiError } from '@/lib/query-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

const FOLDER_TABS: ReadonlyArray<{ id: 'all' | AdminMediaFolder; label: string }> = [
  { id: 'all', label: 'All Folders' },
  { id: 'products', label: 'Products' },
  { id: 'brands', label: 'Brands' },
  { id: 'banners', label: 'Banners' },
];

function MediaDetailModal({
  asset,
  isReadOnly,
  onClose,
  onSaved,
  onDeleted,
}: {
  asset: AdminMediaAsset | null;
  isReadOnly: boolean;
  onClose: () => void;
  onSaved: (updated: AdminMediaAsset) => void;
  onDeleted: (deletedId: string) => void;
}): React.JSX.Element | null {
  const [displayName, setDisplayName] = React.useState('');
  const [altText, setAltText] = React.useState('');
  const [tagsInput, setTagsInput] = React.useState('');
  const [copiedUrl, setCopiedUrl] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (asset) {
      setDisplayName(asset.displayName);
      setAltText(asset.altText ?? '');
      setTagsInput(asset.tags.join(', '));
      setCopiedUrl(false);
      setConfirmDelete(false);
      setError(null);
    }
  }, [asset]);

  React.useEffect(() => {
    if (!asset) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [asset, onClose]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!asset) throw new Error('No asset selected');
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      return updateAdminMediaAsset(asset.id, {
        displayName: displayName.trim() || asset.displayName,
        altText: altText.trim() || null,
        tags: parsedTags,
      });
    },
    onSuccess: (updated) => {
      onSaved(updated);
      onClose();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Unable to save image details.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!asset) throw new Error('No asset selected');
      return deleteAdminMediaAsset(asset.id);
    },
    onSuccess: (res) => {
      onDeleted(res.id);
      onClose();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Unable to delete image from R2.');
    },
  });

  if (!asset) return null;

  const handleCopyUrl = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(asset.fullUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setError('Clipboard permission denied. Copy the URL from the field below.');
    }
  };

  const isBusy = updateMutation.isPending || deleteMutation.isPending;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="bg-espresso/50 fixed inset-0" aria-hidden="true" onClick={onClose} />
      <div className="border-strong bg-paper shadow-popover relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-lg border">
        <div className="border-ledger bg-linen flex items-center justify-between border-b px-5 py-3.5">
          <div className="min-w-0">
            <h2 id="media-detail-title" className="text-espresso truncate text-base font-semibold">
              {asset.displayName}
            </h2>
            <p className="text-walnut truncate font-mono text-xs">{asset.fileName}</p>
          </div>
          <button
            type="button"
            aria-label="Close image details"
            onClick={onClose}
            className="text-walnut hover:bg-paper hover:text-espresso inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid gap-6 p-5 md:grid-cols-[260px_1fr]">
          {/* Preview & Metadata */}
          <div className="space-y-3">
            <div className="border-ledger bg-linen overflow-hidden rounded-lg border">
              <img
                src={asset.cardUrl || asset.fullUrl}
                alt={asset.altText || asset.displayName}
                className="aspect-square w-full object-contain p-2"
              />
            </div>

            <div className="border-ledger bg-linen/50 space-y-2 rounded-md border p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-walnut">Dimensions</span>
                <span className="text-espresso font-mono font-medium">
                  {asset.width} × {asset.height}px
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-walnut">Optimized Size</span>
                <span className="text-espresso font-mono font-medium">
                  {formatFileSize(asset.sizeBytes)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-walnut">Folder</span>
                <Badge variant="code">{asset.folder}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-walnut">Product Usage</span>
                <Badge variant={asset.usageCount > 0 ? 'confirmed' : 'neutral'}>
                  {asset.usageCount > 0 ? `Used in ${asset.usageCount}` : 'Unused'}
                </Badge>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="media-detail-url">Cloudflare R2 URL</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  id="media-detail-url"
                  readOnly
                  value={asset.fullUrl}
                  className="h-8 font-mono text-[11px]"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopyUrl()}
                  aria-label="Copy R2 image URL"
                >
                  {copiedUrl ? (
                    <Check className="text-status-success-ink h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </Button>
              </div>
            </div>
          </div>

          {/* Editable Attributes */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isReadOnly) updateMutation.mutate();
            }}
            className="flex flex-col justify-between space-y-4"
          >
            <div className="space-y-4">
              {error ? (
                <div
                  role="alert"
                  className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3 py-2 text-xs font-medium"
                >
                  {error}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="media-display-name" required>
                  Image Title (Searchable Name)
                </Label>
                <Input
                  id="media-display-name"
                  disabled={isReadOnly || isBusy}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. French Avenue Liquid Brun 100ml Front"
                />
                <p className="text-walnut text-xs">
                  Used to match and identify this image inside Add / Edit Product.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="media-alt-text">Default Alt Text</Label>
                <Input
                  id="media-alt-text"
                  disabled={isReadOnly || isBusy}
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Descriptive alt text for storefront SEO & screen readers"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="media-tags">Product / Keyword Tags (comma-separated)</Label>
                <Input
                  id="media-tags"
                  disabled={isReadOnly || isBusy}
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="e.g. Liquid Brun, French Avenue, 100ml, bottle"
                />
              </div>
            </div>

            <div className="border-ledger flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              {!isReadOnly ? (
                confirmDelete ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-status-danger-ink text-xs font-medium">
                      {asset.usageCount > 0
                        ? `Used by ${asset.usageCount} product slot(s). Delete from R2 anyway?`
                        : 'Permanently delete from R2?'}
                    </span>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => deleteMutation.mutate()}
                    >
                      {deleteMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => setConfirmDelete(true)}
                    className="text-btn-red hover:bg-status-danger-bg"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete from R2</span>
                  </Button>
                )
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="md" onClick={onClose}>
                  Close
                </Button>
                {!isReadOnly ? (
                  <Button type="submit" variant="primary" size="md" disabled={isBusy}>
                    {updateMutation.isPending ? 'Saving...' : 'Save Details'}
                  </Button>
                ) : null}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function MediaGalleryPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const { isReadOnly } = useAdminSession();

  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [folderFilter, setFolderFilter] = React.useState<'all' | AdminMediaFolder>('all');
  const [page, setPage] = React.useState(1);

  const [showUploader, setShowUploader] = React.useState(false);
  const [uploadFolder, setUploadFolder] = React.useState<AdminMediaFolder>('products');
  const [uploadTags, setUploadTags] = React.useState('');
  const [isDragOver, setIsDragOver] = React.useState(false);
  const [uploadStatus, setUploadStatus] = React.useState<{
    total: number;
    completed: number;
    error: string | null;
  } | null>(null);

  const [selectedAsset, setSelectedAsset] = React.useState<AdminMediaAsset | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const mediaQuery = useQuery({
    queryKey: ['admin', 'media', { search: debouncedSearch, folder: folderFilter, page }],
    queryFn: () =>
      listAdminMedia({
        search: debouncedSearch,
        folder: folderFilter,
        page,
        limit: 24,
      }),
  });

  const handleUploadFiles = async (files: FileList | null): Promise<void> => {
    if (!files || files.length === 0 || isReadOnly) return;
    const fileArray = Array.from(files);
    const parsedTags = uploadTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setUploadStatus({ total: fileArray.length, completed: 0, error: null });

    let completedCount = 0;
    try {
      for (const file of fileArray) {
        await uploadAdminMediaAsset(file, {
          folder: uploadFolder,
          tags: parsedTags,
        });
        completedCount += 1;
        setUploadStatus({ total: fileArray.length, completed: completedCount, error: null });
      }
      await queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
      setTimeout(() => setUploadStatus(null), 1500);
    } catch (err) {
      setUploadStatus({
        total: fileArray.length,
        completed: completedCount,
        error:
          err instanceof ApiError
            ? err.message
            : 'Upload failed. Verify Cloudflare R2 credentials and file format.',
      });
    }
  };

  const handleCopyCardUrl = async (
    event: React.MouseEvent,
    asset: AdminMediaAsset,
  ): Promise<void> => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(asset.fullUrl);
      setCopiedId(asset.id);
      setTimeout(() => setCopiedId((prev) => (prev === asset.id ? null : prev)), 1500);
    } catch {
      setSelectedAsset(asset);
    }
  };

  const items = mediaQuery.data?.data ?? [];
  const meta = mediaQuery.data?.meta ?? { page: 1, limit: 24, total: 0, totalPages: 1 };

  return (
    <div className="mx-auto w-full max-w-[1360px] flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-espresso text-2xl font-bold tracking-tight">Image Gallery</h1>
            <Badge variant="neutral">{meta.total} assets</Badge>
          </div>
          <p className="text-walnut mt-1 text-sm">
            Central Cloudflare R2 media library with searchable titles, product tags, and optimized
            WebP variants.
          </p>
        </div>

        {!isReadOnly ? (
          <Button variant="primary" size="md" onClick={() => setShowUploader((prev) => !prev)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{showUploader ? 'Hide Uploader' : 'Upload Images'}</span>
          </Button>
        ) : null}
      </div>

      {/* Collapsible Upload Dropzone */}
      {showUploader && !isReadOnly ? (
        <div className="border-strong bg-paper shadow-sheet space-y-4 rounded-lg border p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gallery-upload-folder">Destination R2 Folder</Label>
              <Select
                id="gallery-upload-folder"
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value as AdminMediaFolder)}
              >
                <option value="products">Products (`products/`)</option>
                <option value="brands">Brands (`brands/`)</option>
                <option value="banners">Banners (`banners/`)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gallery-upload-tags">
                Product / Keyword Tags (Optional, improves product matching)
              </Label>
              <Input
                id="gallery-upload-tags"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder="e.g. Liquid Brun, French Avenue, 100ml"
              />
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              void handleUploadFiles(e.dataTransfer.files);
            }}
            className={cn(
              'rounded-lg border border-dashed p-6 text-center transition-colors duration-150',
              isDragOver ? 'border-btn-blue bg-amber-wash/50' : 'border-strong bg-linen/40',
            )}
          >
            <div className="flex flex-col items-center justify-center gap-2.5">
              <Upload className="text-walnut h-6 w-6" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-espresso text-sm font-medium">
                  Drag &amp; drop product images here, or click to browse
                </p>
                <p className="text-walnut text-xs">
                  JPG, PNG, WebP, or AVIF up to 10 MB. Automatically generates 150px, 600px, and
                  1200px WebP assets on Cloudflare R2.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={uploadStatus !== null && uploadStatus.error === null}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {uploadStatus && !uploadStatus.error
                    ? `Uploading ${uploadStatus.completed}/${uploadStatus.total}...`
                    : 'Choose Files'}
                </span>
              </Button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                void handleUploadFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {uploadStatus?.error ? (
            <div
              role="alert"
              className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3.5 py-2.5 text-xs font-medium"
            >
              {uploadStatus.error}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Search & Folder Filter Bar */}
      <div className="border-strong bg-paper shadow-sheet flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <div className="bg-linen inline-flex flex-wrap rounded-md p-0.5">
          {FOLDER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFolderFilter(tab.id);
                setPage(1);
              }}
              className={
                folderFilter === tab.id
                  ? 'bg-elevated text-espresso shadow-sheet cursor-pointer rounded-sm px-3 py-1.5 text-xs font-semibold'
                  : 'text-walnut hover:text-espresso cursor-pointer rounded-sm px-3 py-1.5 text-xs font-medium'
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="text-muted pointer-events-none absolute top-2.5 left-2.5 h-4 w-4" />
          <Input
            type="search"
            aria-label="Search media by title, filename, tag, or alt text"
            placeholder="Search by product name, filename, tag..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {/* Media Grid */}
      <div className="border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border p-5">
        {mediaQuery.isLoading ? (
          <div
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5"
            role="status"
            aria-busy="true"
            aria-label="Loading image gallery"
          >
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="bg-linen aspect-square animate-pulse rounded-lg" />
            ))}
          </div>
        ) : mediaQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Unable to load image gallery</p>
              <p className="text-walnut text-xs">
                {mediaQuery.error instanceof Error
                  ? mediaQuery.error.message
                  : 'Check backend API connectivity and retry.'}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void mediaQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <ImageIcon className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">No images found</h2>
              <p className="text-walnut text-xs">
                {debouncedSearch
                  ? 'Try clearing your search query or switching folders.'
                  : 'Upload your first fragrance bottle or banner image to Cloudflare R2.'}
              </p>
            </div>
            {!isReadOnly ? (
              <Button variant="primary" size="sm" onClick={() => setShowUploader(true)}>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Images</span>
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {items.map((asset) => (
                <div
                  key={asset.id}
                  className="border-ledger bg-paper hover:border-strong group flex flex-col overflow-hidden rounded-lg border transition-colors duration-150"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedAsset(asset)}
                    className="bg-linen relative aspect-square w-full cursor-pointer overflow-hidden text-left"
                  >
                    <img
                      src={asset.cardUrl || asset.thumbnailUrl}
                      alt={asset.altText || asset.displayName}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <span className="bg-sidebar/80 text-sidebar-ink absolute top-2 left-2 rounded-xs px-1.5 py-0.5 font-mono text-[10px] uppercase">
                      {asset.folder}
                    </span>
                    {asset.usageCount > 0 ? (
                      <span className="bg-status-success-bg text-status-success-ink border-status-success-border absolute top-2 right-2 rounded-xs border px-1.5 py-0.5 text-[10px] font-semibold">
                        In use ({asset.usageCount})
                      </span>
                    ) : null}
                  </button>

                  <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => setSelectedAsset(asset)}
                        className="text-espresso line-clamp-1 cursor-pointer text-left text-xs font-semibold hover:underline"
                        title={asset.displayName}
                      >
                        {asset.displayName}
                      </button>
                      <p
                        className="text-muted truncate font-mono text-[11px]"
                        title={asset.fileName}
                      >
                        {asset.fileName}
                      </p>
                      <p className="text-walnut font-mono text-[11px]">
                        {asset.width}×{asset.height} · {formatFileSize(asset.sizeBytes)}
                      </p>
                      {asset.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {asset.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="bg-linen text-walnut rounded-xs px-1.5 py-0.5 text-[10px]"
                            >
                              {tag}
                            </span>
                          ))}
                          {asset.tags.length > 2 ? (
                            <span className="text-muted text-[10px]">+{asset.tags.length - 2}</span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="border-ledger flex items-center justify-between border-t pt-2">
                      <button
                        type="button"
                        onClick={(e) => void handleCopyCardUrl(e, asset)}
                        className="text-walnut hover:text-espresso inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium"
                      >
                        {copiedId === asset.id ? (
                          <>
                            <Check className="text-status-success-ink h-3 w-3" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedAsset(asset)}
                        className="text-amber inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold hover:underline"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>{isReadOnly ? 'Inspect' : 'Edit'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {meta.totalPages > 1 ? (
              <div className="border-ledger flex items-center justify-between border-t pt-4">
                <p className="text-walnut text-xs">
                  Page {meta.page} of {meta.totalPages} ({meta.total} total)
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <MediaDetailModal
        asset={selectedAsset}
        isReadOnly={isReadOnly}
        onClose={() => setSelectedAsset(null)}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] })}
        onDeleted={() => void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] })}
      />
    </div>
  );
}
