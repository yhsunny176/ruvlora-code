import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { CompareDialog, compareKeyAction } from '@/components/media/converter/compare-dialog';
import type { ConversionItem } from '@/components/media/converter/conversion-queue';
import type { AdminMediaAsset } from '@/lib/admin-media-client';

function asset(id: string): AdminMediaAsset {
  return {
    id,
    fileName: `${id}.jpg`,
    displayName: id,
    altText: null,
    folder: 'products',
    assetRole: 'gallery',
    tags: [],
    thumbnailUrl: `https://cdn.test/${id}-thumb.webp`,
    cardUrl: `https://cdn.test/${id}-card.webp`,
    fullUrl: `https://cdn.test/${id}-full.webp`,
    width: 4000,
    height: 3000,
    sizeBytes: 90_000,
    format: 'webp',
    usageCount: 0,
    status: 'draft',
    masterUrl: `https://cdn.test/${id}-master.webp`,
    masterWidth: 4000,
    masterHeight: 3000,
    masterSizeBytes: 84_000,
    originalSizeBytes: 4_200_000,
    encodeQuality: 82,
    createdAt: '2026-11-30T10:00:00.000Z',
    updatedAt: '2026-11-30T10:00:00.000Z',
  };
}

function item(id: string): ConversionItem {
  return {
    clientId: `c-${id}`,
    file: new File([new Uint8Array(4)], `${id}.jpg`, { type: 'image/jpeg' }),
    status: 'converted',
    progress: 1,
    attempts: 1,
    error: null,
    result: asset(id),
  };
}

const items = [item('lion'), item('brun'), item('khamrah')];

describe('CompareDialog', () => {
  const html = renderToStaticMarkup(
    <CompareDialog
      items={items}
      index={1}
      originalUrl={(clientId) => `blob:local/${clientId}`}
      onIndexChange={vi.fn()}
      onClose={vi.fn()}
    />,
  );

  it('is a labelled modal dialog showing which image of how many', () => {
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="compare-dialog-title"');
    expect(html).toContain('brun.jpg');
    expect(html).toContain('2 of 3');
  });

  it('puts your original and the WebP master in the same frame', () => {
    expect(html).toContain('src="blob:local/c-brun"');
    expect(html).toContain('src="https://cdn.test/brun-master.webp"');
    expect(html).toContain('Original');
    expect(html).toContain('WebP');
  });

  it('moves the divider with a native, labelled range input', () => {
    expect(html).toMatch(/<input[^>]*type="range"[^>]*aria-label="Divider position/);
  });

  it('offers Fit, 100 % and 200 % zoom as toggle buttons', () => {
    expect(html).toMatch(/aria-pressed="true"[^>]*>Fit</);
    expect(html).toContain('>100%<');
    expect(html).toContain('>200%<');
  });

  it('shows the numbers behind the comparison', () => {
    expect(html).toContain('4000 × 3000');
    expect(html).toContain('4.0 MB');
    expect(html).toContain('82 KB');
    expect(html).toContain('−98%');
    expect(html).toContain('q82');
  });

  it('labels previous/next with the keyboard shortcuts', () => {
    expect(html).toContain('aria-label="Previous image ([)"');
    expect(html).toContain('aria-label="Next image (])"');
  });
});

describe('compareKeyAction', () => {
  const at = { index: 1, count: 3, divider: 50 };

  it('closes on Escape', () => {
    expect(compareKeyAction('Escape', at)).toEqual({ type: 'close' });
  });

  it('switches images with [ and ], stopping at the ends', () => {
    expect(compareKeyAction('[', at)).toEqual({ type: 'index', index: 0 });
    expect(compareKeyAction(']', at)).toEqual({ type: 'index', index: 2 });
    expect(compareKeyAction(']', { ...at, index: 2 })).toBeNull();
    expect(compareKeyAction('[', { ...at, index: 0 })).toBeNull();
  });

  it('moves the divider with the arrow keys, within 0-100', () => {
    expect(compareKeyAction('ArrowLeft', at)).toEqual({ type: 'divider', divider: 45 });
    expect(compareKeyAction('ArrowRight', { ...at, divider: 98 })).toEqual({
      type: 'divider',
      divider: 100,
    });
  });

  it('ignores other keys', () => {
    expect(compareKeyAction('a', at)).toBeNull();
  });
});
