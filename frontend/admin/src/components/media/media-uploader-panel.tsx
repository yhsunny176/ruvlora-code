'use client';

import * as React from 'react';
import { Image as ImageIcon, LayoutGrid, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { AdminMediaAssetRole, AdminMediaFolder } from '@/lib/admin-media-client';
import { cn } from '@/lib/utils';

export interface MediaUploaderPanelProps {
  uploadFolder: AdminMediaFolder;
  uploadRole: AdminMediaAssetRole;
  uploadTags: string;
  uploadStatus: {
    total: number;
    completed: number;
    error: string | null;
  } | null;
  onChangeFolder: (folder: AdminMediaFolder) => void;
  onChangeRole: (role: AdminMediaAssetRole) => void;
  onChangeTags: (tags: string) => void;
  onUploadFiles: (files: FileList | null) => void;
}

const PRODUCT_ROLE_OPTIONS: ReadonlyArray<{
  role: 'thumbnail' | 'gallery';
  title: string;
  description: string;
}> = [
  {
    role: 'thumbnail',
    title: 'Product Thumbnail',
    description: 'Shown on storefront product cards & listings',
  },
  {
    role: 'gallery',
    title: 'Product Details Image',
    description: 'Shown in the product details page gallery',
  },
];

export function MediaUploaderPanel({
  uploadFolder,
  uploadRole,
  uploadTags,
  uploadStatus,
  onChangeFolder,
  onChangeRole,
  onChangeTags,
  onUploadFiles,
}: MediaUploaderPanelProps): React.JSX.Element {
  const [isDragOver, setIsDragOver] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const isUploading = uploadStatus !== null && uploadStatus.error === null;
  const activeRoleLabel =
    uploadFolder !== 'products'
      ? `${uploadFolder.charAt(0).toUpperCase()}${uploadFolder.slice(1)} Asset`
      : uploadRole === 'thumbnail'
        ? 'Product Thumbnail'
        : 'Product Details Image';

  return (
    <div className="border-strong bg-paper shadow-sheet space-y-4 rounded-lg border p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="gallery-upload-folder">Destination Folder</Label>
          <Select
            id="gallery-upload-folder"
            value={uploadFolder}
            onChange={(e) => {
              const nextFolder = e.target.value as AdminMediaFolder;
              onChangeFolder(nextFolder);
              if (nextFolder === 'products' && uploadRole === 'general') {
                onChangeRole('thumbnail');
              } else if (nextFolder !== 'products') {
                onChangeRole('general');
              }
            }}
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
            onChange={(e) => onChangeTags(e.target.value)}
            placeholder="e.g. Liquid Brun, French Avenue, 100ml"
          />
        </div>
      </div>

      {uploadFolder === 'products' ? (
        <div className="space-y-2">
          <Label>Upload Purpose</Label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PRODUCT_ROLE_OPTIONS.map((option) => {
              const isSelected = uploadRole === option.role;
              return (
                <button
                  key={option.role}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChangeRole(option.role)}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-left transition-colors duration-150',
                    isSelected
                      ? 'border-btn-blue bg-amber-wash/50 ring-btn-blue/20 ring-1'
                      : 'border-ledger bg-paper hover:border-strong hover:bg-linen/40',
                  )}
                >
                  {option.role === 'thumbnail' ? (
                    <LayoutGrid
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        isSelected ? 'text-btn-blue' : 'text-walnut',
                      )}
                      aria-hidden="true"
                    />
                  ) : (
                    <ImageIcon
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        isSelected ? 'text-btn-blue' : 'text-walnut',
                      )}
                      aria-hidden="true"
                    />
                  )}
                  <div className="space-y-0.5">
                    <div className="text-espresso text-sm font-semibold">{option.title}</div>
                    <div className="text-walnut text-xs">{option.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          onUploadFiles(e.dataTransfer.files);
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
              Uploading as <span className="font-semibold">{activeRoleLabel}</span> — drag &amp;
              drop or browse
            </p>
            <p className="text-walnut text-xs">
              JPG, PNG, WebP, or AVIF up to 10 MB. Generates 150px, 600px, and 1200px WebP files on
              Cloudflare R2.
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isUploading
                ? `Uploading ${uploadStatus.completed}/${uploadStatus.total}...`
                : `Upload ${activeRoleLabel}`}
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
            onUploadFiles(e.target.files);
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
  );
}
