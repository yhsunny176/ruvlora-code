'use client';

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import { Check, Copy, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  deleteAdminMediaAsset,
  formatFileSize,
  updateAdminMediaAsset,
  type AdminMediaAsset,
  type AdminMediaAssetRole,
} from '@/lib/admin-media-client';
import { ApiError } from '@/lib/query-client';

export interface MediaDetailModalProps {
  asset: AdminMediaAsset | null;
  isReadOnly: boolean;
  onClose: () => void;
  onSaved: (updated: AdminMediaAsset) => void;
  onDeleted: (deletedId: string) => void;
}

export function MediaDetailModal({
  asset,
  isReadOnly,
  onClose,
  onSaved,
  onDeleted,
}: MediaDetailModalProps): React.JSX.Element | null {
  const [displayName, setDisplayName] = React.useState('');
  const [altText, setAltText] = React.useState('');
  const [assetRole, setAssetRole] = React.useState<AdminMediaAssetRole>('gallery');
  const [tagsInput, setTagsInput] = React.useState('');
  const [copiedUrl, setCopiedUrl] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (asset) {
      setDisplayName(asset.displayName);
      setAltText(asset.altText ?? '');
      setAssetRole(asset.assetRole);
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
        assetRole,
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
                <Label htmlFor="media-asset-role">Image Type</Label>
                <Select
                  id="media-asset-role"
                  disabled={isReadOnly || isBusy}
                  value={assetRole}
                  onChange={(e) => setAssetRole(e.target.value as AdminMediaAssetRole)}
                >
                  <option value="thumbnail">Product Thumbnail (Storefront Cards)</option>
                  <option value="gallery">Product Details Image (Detail Page Gallery)</option>
                  <option value="general">General / Brand / Banner</option>
                </Select>
              </div>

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
