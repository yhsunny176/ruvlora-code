'use client';

import * as React from 'react';
import { ImagePlus } from 'lucide-react';
import { MEDIA_MAX_BATCH_FILES, MEDIA_MAX_UPLOAD_BYTES } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { AdminMediaAssetRole, AdminMediaFolder } from '@/lib/admin-media-client';
import { cn } from '@/lib/utils';
import type { ConvertSettings } from './conversion-runner';

const RASTER_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif';

const PRODUCT_ROLES: ReadonlyArray<{ role: AdminMediaAssetRole; title: string; hint: string }> = [
  { role: 'thumbnail', title: 'Product Thumbnail', hint: 'Storefront cards & listings' },
  { role: 'gallery', title: 'Product Details Image', hint: 'Product page gallery' },
];

export interface ConverterDropZoneProps {
  settings: ConvertSettings;
  autoConvert: boolean;
  disabled?: boolean;
  onSettingsChange: (next: ConvertSettings) => void;
  onAutoConvertChange: (next: boolean) => void;
  onFiles: (files: File[]) => void;
}

function parseTags(raw: string): string[] {
  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 20);
}

/** Destination settings + drop zone. Settings apply to images that have not started yet. */
export function ConverterDropZone({
  settings,
  autoConvert,
  disabled = false,
  onSettingsChange,
  onAutoConvertChange,
  onFiles,
}: ConverterDropZoneProps): React.JSX.Element {
  const [isDragOver, setIsDragOver] = React.useState(false);
  const [tagText, setTagText] = React.useState(settings.tags.join(', '));
  const inputRef = React.useRef<HTMLInputElement>(null);
  const accept = settings.folder === 'brands' ? `${RASTER_ACCEPT},image/svg+xml` : RASTER_ACCEPT;
  const maxMb = MEDIA_MAX_UPLOAD_BYTES / 1024 / 1024;

  const changeFolder = (folder: AdminMediaFolder): void => {
    onSettingsChange({
      ...settings,
      folder,
      assetRole: folder === 'products' ? (settings.assetRole ?? 'gallery') : 'general',
    });
  };

  return (
    <section
      aria-labelledby="converter-upload-heading"
      className="border-strong bg-paper space-y-4 rounded-lg border p-5"
    >
      <h2 id="converter-upload-heading" className="sr-only">
        Add images
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] xl:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="converter-folder">Save to folder</Label>
          <Select
            id="converter-folder"
            value={settings.folder}
            disabled={disabled}
            onChange={(event) => changeFolder(event.target.value as AdminMediaFolder)}
          >
            <option value="products">Products</option>
            <option value="banners">Banners (copies up to 2560 px)</option>
            <option value="brands">Brands (logos, SVG allowed)</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="converter-tags">Tags (optional)</Label>
          <Input
            id="converter-tags"
            value={tagText}
            disabled={disabled}
            placeholder="Comma separated, e.g. Liquid Brun, 100ml"
            onChange={(event) => {
              setTagText(event.target.value);
              onSettingsChange({ ...settings, tags: parseTags(event.target.value) });
            }}
          />
        </div>
        <Switch
          className="sm:col-span-2 xl:col-span-1 xl:pb-1.5"
          checked={autoConvert}
          onCheckedChange={onAutoConvertChange}
          label="Optimise as soon as they're added"
          description="Turn off to review the list first"
        />
      </div>

      {settings.folder === 'products' ? (
        <fieldset className="space-y-2">
          <legend className="text-espresso text-sm font-medium">Used as</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PRODUCT_ROLES.map((option) => {
              const selected = (settings.assetRole ?? 'gallery') === option.role;
              return (
                <button
                  key={option.role}
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => onSettingsChange({ ...settings, assetRole: option.role })}
                  className={cn(
                    'focus-visible:ring-focus-ring flex cursor-pointer flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
                    selected
                      ? 'border-btn-blue bg-amber-wash/50 ring-btn-blue/20 ring-1'
                      : 'border-ledger bg-paper hover:border-strong hover:bg-linen/40',
                  )}
                >
                  <span className="text-espresso text-sm font-semibold">{option.title}</span>
                  <span className="text-walnut text-xs">{option.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragOver(false);
          if (!disabled) onFiles(Array.from(event.dataTransfer.files));
        }}
        className={cn(
          'rounded-lg border border-dashed px-6 py-8 text-center transition-colors duration-150',
          isDragOver ? 'border-btn-blue bg-amber-wash/50' : 'border-strong bg-linen/40',
          disabled && 'opacity-60',
        )}
      >
        <div className="flex flex-col items-center gap-3">
          <ImagePlus className="text-walnut h-7 w-7" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-espresso text-sm font-medium">
              Drop images here, or choose them from your computer
            </p>
            <p className="text-walnut text-xs">
              JPG, PNG, WebP or AVIF{settings.folder === 'brands' ? ' (and SVG logos)' : ''}, up to{' '}
              {maxMb} MB each, {MEDIA_MAX_BATCH_FILES} per batch. Saved as WebP at the original
              size, plus smaller copies for fast pages.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            Choose images
          </Button>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(event) => {
            if (event.target.files) onFiles(Array.from(event.target.files));
            event.target.value = '';
          }}
        />
      </div>
    </section>
  );
}
