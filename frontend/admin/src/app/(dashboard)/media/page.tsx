'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  Copy,
  Image as ImageIcon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Upload,
  Layers,
} from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useClampPage } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import { MediaDetailModal } from '@/components/media/media-detail-modal';
import { MediaUploaderPanel } from '@/components/media/media-uploader-panel';
import {
  formatFileSize,
  getMediaRoleLabel,
  listAdminMedia,
  uploadAdminMediaAsset,
  type AdminMediaAsset,
  type AdminMediaAssetRole,
  type AdminMediaFolder,
} from '@/lib/admin-media-client';
import { ApiError } from '@/lib/query-client';
import { useCan } from '@/lib/use-admin-session';

type GalleryViewId = 'all' | 'thumbnails' | 'details' | 'brands' | 'banners';

const GALLERY_VIEWS: ReadonlyArray<{
  id: GalleryViewId;
  label: string;
  folder: 'all' | AdminMediaFolder;
  assetRole: 'all' | AdminMediaAssetRole;
}> = [
  { id: 'all', label: 'All Images', folder: 'all', assetRole: 'all' },
  {
    id: 'thumbnails',
    label: 'Product Thumbnails',
    folder: 'products',
    assetRole: 'thumbnail',
  },
  { id: 'details', label: 'Product Details', folder: 'products', assetRole: 'gallery' },
  { id: 'brands', label: 'Brands', folder: 'brands', assetRole: 'all' },
  { id: 'banners', label: 'Banners', folder: 'banners', assetRole: 'all' },
];

export default function MediaGalleryPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const isReadOnly = !useCan('media.edit');

  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [activeView, setActiveView] = React.useState<GalleryViewId>('all');
  const [page, setPage] = React.useState(1);

  const [showUploader, setShowUploader] = React.useState(false);
  const [uploadFolder, setUploadFolder] = React.useState<AdminMediaFolder>('products');
  const [uploadRole, setUploadRole] = React.useState<AdminMediaAssetRole>('thumbnail');
  const [uploadTags, setUploadTags] = React.useState('');
  const [uploadStatus, setUploadStatus] = React.useState<{
    total: number;
    completed: number;
  } | null>(null);

  const [selectedAsset, setSelectedAsset] = React.useState<AdminMediaAsset | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const currentViewConfig = GALLERY_VIEWS.find((v) => v.id === activeView) ?? GALLERY_VIEWS[0]!;

  const mediaQuery = useQuery({
    queryKey: [
      'admin',
      'media',
      {
        search: debouncedSearch,
        folder: currentViewConfig.folder,
        assetRole: currentViewConfig.assetRole,
        page,
      },
    ],
    queryFn: () =>
      listAdminMedia({
        search: debouncedSearch,
        folder: currentViewConfig.folder,
        assetRole: currentViewConfig.assetRole,
        page,
        limit: 24,
      }),
  });

  const handleOpenUploader = (): void => {
    if (!showUploader) {
      if (activeView === 'thumbnails') {
        setUploadFolder('products');
        setUploadRole('thumbnail');
      } else if (activeView === 'details') {
        setUploadFolder('products');
        setUploadRole('gallery');
      } else if (activeView === 'brands') {
        setUploadFolder('brands');
        setUploadRole('general');
      } else if (activeView === 'banners') {
        setUploadFolder('banners');
        setUploadRole('general');
      }
    }
    setShowUploader((prev) => !prev);
  };

  const handleUploadFiles = async (files: FileList | null): Promise<void> => {
    if (!files || files.length === 0 || isReadOnly) return;
    const fileArray = Array.from(files);
    const parsedTags = uploadTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setUploadStatus({ total: fileArray.length, completed: 0 });

    let completedCount = 0;
    try {
      for (const file of fileArray) {
        await uploadAdminMediaAsset(file, {
          folder: uploadFolder,
          assetRole: uploadFolder === 'products' ? uploadRole : 'general',
          tags: parsedTags,
        });
        completedCount += 1;
        setUploadStatus({ total: fileArray.length, completed: completedCount });
      }
      await queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
      toast.success(
        fileArray.length === 1 ? 'Image uploaded.' : `${fileArray.length} images uploaded.`,
      );
    } catch (err) {
      const reason =
        err instanceof ApiError
          ? err.message
          : 'Upload failed. Verify Cloudflare R2 credentials and file format.';
      toast.error(reason, {
        description:
          completedCount > 0 ? `${completedCount} of ${fileArray.length} uploaded.` : undefined,
      });
      if (completedCount > 0) {
        await queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
      }
    } finally {
      setUploadStatus(null);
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
  useClampPage(page, mediaQuery.data?.meta.totalPages, setPage);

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
            Upload and filter Product Thumbnails (storefront cards) separately from Product Details
            images.
          </p>
        </div>

        {!isReadOnly ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/media/convert"
              className="bg-paper text-walnut border-strong hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-9 items-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              Bulk convert
            </Link>
            <Button variant="primary" size="md" onClick={handleOpenUploader}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{showUploader ? 'Hide Uploader' : 'Upload Images'}</span>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Collapsible Uploader */}
      {showUploader && !isReadOnly ? (
        <MediaUploaderPanel
          uploadFolder={uploadFolder}
          uploadRole={uploadRole}
          uploadTags={uploadTags}
          uploadStatus={uploadStatus}
          onChangeFolder={setUploadFolder}
          onChangeRole={setUploadRole}
          onChangeTags={setUploadTags}
          onUploadFiles={(files) => void handleUploadFiles(files)}
        />
      ) : null}

      {/* Search & Role/Folder Filter Bar */}
      <div className="border-strong bg-paper shadow-sheet flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <div className="bg-linen inline-flex flex-wrap rounded-md p-0.5">
          {GALLERY_VIEWS.map((view) => (
            <button
              key={view.id}
              type="button"
              onClick={() => {
                setActiveView(view.id);
                setPage(1);
              }}
              className={
                activeView === view.id
                  ? 'bg-elevated text-espresso shadow-sheet cursor-pointer rounded-sm px-3 py-1.5 text-xs font-semibold'
                  : 'text-walnut hover:text-espresso cursor-pointer rounded-sm px-3 py-1.5 text-xs font-medium'
              }
            >
              {view.label}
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
              <h2 className="text-espresso text-base font-semibold">
                No {currentViewConfig.label.toLowerCase()} found
              </h2>
              <p className="text-walnut text-xs">
                {debouncedSearch
                  ? 'Try clearing your search query or switching tabs.'
                  : 'Upload images as Product Thumbnails or Product Details images to organize your catalog.'}
              </p>
            </div>
            {!isReadOnly ? (
              <Button variant="primary" size="sm" onClick={handleOpenUploader}>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Images</span>
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {items.map((asset) => {
                const roleLabel =
                  asset.folder === 'products' ? getMediaRoleLabel(asset.assetRole) : asset.folder;

                return (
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
                      <span
                        className={
                          asset.assetRole === 'thumbnail' && asset.folder === 'products'
                            ? 'bg-status-info-bg text-status-info-ink border-status-info-border absolute top-2 left-2 rounded-xs border px-1.5 py-0.5 text-[10px] font-semibold'
                            : 'bg-sidebar/80 text-sidebar-ink absolute top-2 left-2 rounded-xs px-1.5 py-0.5 text-[10px] font-medium'
                        }
                      >
                        {roleLabel}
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
                              <span className="text-muted text-[10px]">
                                +{asset.tags.length - 2}
                              </span>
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
                              <Check
                                className="text-status-success-ink h-3 w-3"
                                aria-hidden="true"
                              />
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
                );
              })}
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
