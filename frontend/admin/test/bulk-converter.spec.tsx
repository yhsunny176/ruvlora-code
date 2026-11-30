import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { ConverterQueueTable } from '@/components/media/converter/converter-queue-table';
import { ConverterStats } from '@/components/media/converter/converter-stats';
import { ConverterActionBar } from '@/components/media/converter/converter-action-bar';
import { ConverterDropZone } from '@/components/media/converter/converter-drop-zone';
import { formatBytes } from '@/components/media/converter/converter-format';
import type { ConversionItem } from '@/components/media/converter/conversion-queue';
import { summarizeQueue } from '@/components/media/converter/conversion-queue';
import type { AdminMediaAsset } from '@/lib/admin-media-client';

const file = (name: string): File => new File([new Uint8Array(8)], name, { type: 'image/jpeg' });

function withSize(f: File, size: number): File {
  Object.defineProperty(f, 'size', { value: size });
  return f;
}

function asset(overrides: Partial<AdminMediaAsset> = {}): AdminMediaAsset {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    fileName: 'lion.jpg',
    displayName: 'lion',
    altText: null,
    folder: 'products',
    assetRole: 'gallery',
    tags: [],
    thumbnailUrl: 'https://cdn.test/1-thumb.webp',
    cardUrl: 'https://cdn.test/1-card.webp',
    fullUrl: 'https://cdn.test/1-full.webp',
    width: 4000,
    height: 3000,
    sizeBytes: 90_000,
    format: 'webp',
    usageCount: 0,
    status: 'draft',
    masterUrl: 'https://cdn.test/1-master.webp',
    masterWidth: 4000,
    masterHeight: 3000,
    masterSizeBytes: 84_000,
    originalSizeBytes: 4_200_000,
    encodeQuality: 82,
    createdAt: '2026-11-30T10:00:00.000Z',
    updatedAt: '2026-11-30T10:00:00.000Z',
    ...overrides,
  };
}

function item(overrides: Partial<ConversionItem>): ConversionItem {
  return {
    clientId: Math.random().toString(36).slice(2),
    file: withSize(file('lion.jpg'), 4_200_000),
    status: 'queued',
    progress: 0,
    attempts: 0,
    error: null,
    result: null,
    ...overrides,
  };
}

const noop = vi.fn();

describe('formatBytes', () => {
  it('formats sizes the way admins read them', () => {
    expect(formatBytes(900)).toBe('900 B');
    expect(formatBytes(84_000)).toBe('82 KB');
    expect(formatBytes(4_200_000)).toBe('4.0 MB');
    expect(formatBytes(182_000_000)).toBe('174 MB');
  });
});

describe('ConverterQueueTable', () => {
  const render = (items: ConversionItem[]) =>
    renderToStaticMarkup(
      <ConverterQueueTable items={items} onRetry={noop} onRemove={noop} onCompare={noop} />,
    );

  it('shows each state in words, not only colour', () => {
    const html = render([
      item({ status: 'queued' }),
      item({ status: 'uploading', progress: 0.42 }),
      item({ status: 'converting', progress: 1 }),
      item({ status: 'retrying', error: 'Image processing is busy' }),
    ]);
    expect(html).toContain('Queued');
    expect(html).toContain('Uploading 42%');
    expect(html).toContain('aria-valuenow="42"');
    expect(html).toContain('Converting');
    expect(html).toContain('Retrying');
  });

  it('shows before and after sizes, savings, dimensions and quality for a converted image', () => {
    const html = render([item({ status: 'converted', progress: 1, result: asset() })]);
    expect(html).toContain('4.0 MB');
    expect(html).toContain('82 KB');
    expect(html).toContain('−98%');
    expect(html).toContain('4000 × 3000');
    expect(html).toContain('q82');
    expect(html).toContain('Compare');
  });

  it('says "Lossless" when the encoder kept every pixel', () => {
    const html = render([
      item({ status: 'converted', result: asset({ encodeQuality: null, masterSizeBytes: 9_000 }) }),
    ]);
    expect(html).toContain('Lossless');
  });

  it('shows the reason and a Retry button for a failed image', () => {
    const html = render([item({ status: 'failed', error: 'Invalid or corrupt image file' })]);
    expect(html).toContain('Failed');
    expect(html).toContain('Invalid or corrupt image file');
    expect(html).toMatch(/<button[^>]*>.*Retry/);
  });

  it('labels row actions with the file name for screen readers', () => {
    const html = render([item({ status: 'failed', file: withSize(file('bottle.png'), 10) })]);
    expect(html).toContain('aria-label="Remove bottle.png"');
    expect(html).toContain('aria-label="Retry bottle.png"');
  });
});

describe('ConverterStats', () => {
  it('summarises the batch: images, converted, failed and space saved', () => {
    const state = {
      batchId: 'b',
      rejected: [],
      items: [
        item({ status: 'converted', result: asset() }),
        item({ status: 'failed', error: 'x' }),
        item({ status: 'queued' }),
      ],
    };
    const html = renderToStaticMarkup(<ConverterStats summary={summarizeQueue(state)} />);
    expect(html).toContain('Images');
    expect(html).toContain('Converted');
    expect(html).toContain('Failed');
    expect(html).toContain('Space Saved');
    expect(html).toContain('−98%');
    expect(html).toContain('4.0 MB → 82 KB');
  });
});

describe('ConverterActionBar', () => {
  const summary = summarizeQueue({
    batchId: 'b',
    rejected: [],
    items: [
      item({ status: 'converted', result: asset() }),
      item({ status: 'converted', result: asset() }),
      item({ status: 'failed', error: 'x' }),
    ],
  });

  it('offers one-click save of every converted image and a retry for failures', () => {
    const html = renderToStaticMarkup(
      <ConverterActionBar
        summary={summary}
        canConvert={false}
        busy={false}
        onConvertAll={noop}
        onRetryFailed={noop}
        onSaveAll={noop}
        onDiscard={noop}
        onNewBatch={noop}
      />,
    );
    expect(html).toContain('role="toolbar"');
    expect(html).toContain('Save 2 to Library');
    expect(html).toContain('Retry 1 failed');
    expect(html).toContain('Discard');
  });
});

describe('ConverterActionBar after a partial save', () => {
  it('says what was saved and what failed, without an empty Save button', () => {
    const summary = summarizeQueue({
      batchId: 'b',
      rejected: [],
      items: [item({ status: 'saved', result: asset() }), item({ status: 'failed', error: 'x' })],
    });
    const html = renderToStaticMarkup(
      <ConverterActionBar
        summary={summary}
        canConvert={false}
        busy={false}
        onConvertAll={noop}
        onRetryFailed={noop}
        onSaveAll={noop}
        onDiscard={noop}
        onNewBatch={noop}
      />,
    );
    expect(html).toContain('1 saved · 1 failed');
    expect(html).not.toContain('Save 0');
  });
});

describe('ConverterDropZone', () => {
  it('accepts SVG only when the Brands folder is chosen', () => {
    const props = {
      settings: { folder: 'products' as const, assetRole: 'gallery' as const, tags: [] },
      autoConvert: true,
      onSettingsChange: noop,
      onAutoConvertChange: noop,
      onFiles: noop,
    };
    expect(renderToStaticMarkup(<ConverterDropZone {...props} />)).not.toContain('image/svg+xml');
    expect(
      renderToStaticMarkup(
        <ConverterDropZone {...props} settings={{ folder: 'brands', tags: [] }} />,
      ),
    ).toContain('image/svg+xml');
  });

  it('states the limits up front', () => {
    const html = renderToStaticMarkup(
      <ConverterDropZone
        settings={{ folder: 'products', assetRole: 'gallery', tags: [] }}
        autoConvert
        onSettingsChange={noop}
        onAutoConvertChange={noop}
        onFiles={noop}
      />,
    );
    expect(html).toContain('20 MB');
    expect(html).toContain('50');
  });
});
