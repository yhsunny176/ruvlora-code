import { performance } from 'node:perf_hooks';
import type { Sharp } from './sharp-loader';
import { findQuality, ssimLuma, type LumaImage } from './image-quality';

export type EncoderFolder = 'products' | 'brands' | 'banners';

/** Widths of the smaller copies made next to the full-size master. Never upscaled. */
export const SIZE_PRESETS: Record<EncoderFolder, { thumb: number; card: number; full: number }> = {
  products: { thumb: 150, card: 600, full: 1200 },
  brands: { thumb: 150, card: 600, full: 1200 },
  banners: { thumb: 640, card: 1280, full: 2560 },
};

/**
 * Detail-window SSIM an encode must reach to count as "looks the same". Owner chose option B at
 * Checkpoint A (2026-11-30): ~30-40 % smaller than the old fixed q90 with no visible change at 2x.
 */
export const QUALITY_TARGET = 0.98;

/** Decompression-bomb guard: ~40 MP (e.g. 7300 x 5480). Larger inputs are rejected by sharp. */
export const MAX_INPUT_PIXELS = 40_000_000;

/**
 * The full-size master is the slowest encode (~1.2 s at 12 MP). effort 6 adds ~25 % time for
 * ~3 % fewer bytes, so the master uses effort 4; the copies customers download use effort 6.
 */
const MASTER_EFFORT = 4;

/** Above this many distinct colours an image is treated as a photo and lossless is not tried. */
const FLAT_GRAPHIC_MAX_COLOURS = 4096;

export interface EncodedImage {
  readonly buffer: Buffer;
  readonly width: number;
  readonly height: number;
  readonly bytes: number;
}

export interface EncodeResult {
  /** Upright dimensions of the upload (after EXIF rotation). */
  readonly width: number;
  readonly height: number;
  readonly originalBytes: number;
  /** WebP quality used for lossy output (also reported when lossless won). */
  readonly quality: number;
  /** False when even the highest quality missed the target (the image is kept at that quality). */
  readonly passed: boolean;
  readonly score: number | null;
  readonly lossless: boolean;
  readonly probes: readonly number[];
  /** Compressed copy at the exact uploaded width/height; null when not requested. */
  readonly master: EncodedImage | null;
  readonly tiers: {
    readonly thumb: EncodedImage;
    readonly card: EncodedImage;
    readonly full: EncodedImage;
  };
  readonly durationMs: number;
}

export interface EncodeOptions {
  readonly includeMaster?: boolean;
  readonly target?: number;
}

interface RawImage {
  readonly data: Buffer;
  readonly width: number;
  readonly height: number;
  readonly channels: 1 | 2 | 3 | 4;
}

type WebpOptions = Parameters<ReturnType<Sharp>['webp']>[0];

/**
 * Converts any supported upload to WebP: decodes once (EXIF rotation applied, sRGB, metadata
 * dropped), picks the lowest quality that still looks the same, then writes a full-size master
 * plus thumb/card/full copies. Flat graphics also try lossless and keep it when it is smaller.
 */
export async function encodeImage(
  sharp: Sharp,
  input: Buffer,
  folder: EncoderFolder,
  options: EncodeOptions = {},
): Promise<EncodeResult> {
  const started = performance.now();
  const preset = SIZE_PRESETS[folder];

  const decoded = await sharp(input, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  const transparent = decoded.info.channels === 4 && hasTransparency(decoded.data);
  const source: RawImage = {
    data: decoded.data,
    width: decoded.info.width,
    height: decoded.info.height,
    channels: decoded.info.channels,
  };

  // Every pipeline starts from the decoded pixels; opaque images drop a useless alpha channel.
  const pipeline = (image: RawImage): ReturnType<Sharp> => {
    const p = sharp(image.data, {
      raw: { width: image.width, height: image.height, channels: image.channels },
    });
    return image.channels === 4 && !transparent ? p.removeAlpha() : p;
  };
  const resized = async (width: number): Promise<RawImage> => {
    if (width >= source.width) return source;
    const out = await pipeline(source).resize(width).raw().toBuffer({ resolveWithObject: true });
    return {
      data: out.data,
      width: out.info.width,
      height: out.info.height,
      channels: out.info.channels,
    };
  };

  const [thumbRaw, cardRaw, fullRaw] = await Promise.all([
    resized(preset.thumb),
    resized(preset.card),
    resized(preset.full),
  ]);

  // Quality is chosen on the largest copy, at its real resolution, and reused for every output.
  const reference = await toLuma(sharp, pipeline(fullRaw));
  const choice = await findQuality(async (quality) => {
    const probe = await pipeline(fullRaw)
      .webp({ quality, effort: 4, smartSubsample: true, alphaQuality: 100 })
      .toBuffer();
    return ssimLuma(reference, await toLuma(sharp, sharp(probe)));
  }, options.target ?? QUALITY_TARGET);

  const lossy: WebpOptions = {
    quality: choice.quality,
    effort: 6,
    smartSubsample: true,
    alphaQuality: 100,
  };
  let settings = lossy;
  let lossless = false;
  // Only flat graphics can win with lossless; decide that first. Photos skip straight to the
  // parallel encodes below, so the full copy and the master are written at the same time.
  let fullOut: EncodedImage | null = null;
  if (transparent || countColours(cardRaw, FLAT_GRAPHIC_MAX_COLOURS) <= FLAT_GRAPHIC_MAX_COLOURS) {
    const [lossyFull, losslessFull] = await Promise.all([
      encode(pipeline(fullRaw), lossy),
      encode(pipeline(fullRaw), { lossless: true, effort: 6 }),
    ]);
    fullOut = lossyFull;
    if (losslessFull.bytes <= lossyFull.bytes) {
      settings = { lossless: true, effort: 6 };
      lossless = true;
      fullOut = losslessFull;
    }
  }

  const fullTask = fullOut ? Promise.resolve(fullOut) : encode(pipeline(fullRaw), settings);
  const [thumb, card, full, master] = await Promise.all([
    encode(pipeline(thumbRaw), settings),
    encode(pipeline(cardRaw), settings),
    fullTask,
    options.includeMaster === false
      ? Promise.resolve(null)
      : fullRaw === source
        ? fullTask
        : encode(pipeline(source), { ...settings, effort: MASTER_EFFORT }),
  ]);

  return {
    width: source.width,
    height: source.height,
    originalBytes: input.length,
    quality: choice.quality,
    passed: choice.passed,
    score: choice.score,
    lossless,
    probes: choice.probes,
    master,
    tiers: { thumb, card, full },
    durationMs: Math.max(performance.now() - started, Number.EPSILON),
  };
}

async function encode(pipeline: ReturnType<Sharp>, options: WebpOptions): Promise<EncodedImage> {
  const { data, info } = await pipeline.webp(options).toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height, bytes: data.length };
}

/** Greyscale pixels for scoring; transparency is flattened onto white like a page background. */
async function toLuma(sharp: Sharp, pipeline: ReturnType<Sharp>): Promise<LumaImage> {
  // Materialise first so flatten/greyscale run on the final pixels, then score.
  const png = await pipeline.png({ compressionLevel: 0 }).toBuffer();
  const { data, info } = await sharp(png)
    .flatten({ background: '#ffffff' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function hasTransparency(rgba: Buffer): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i]! < 255) return true;
  return false;
}

/** Distinct colours, counting stops just past `limit` (cheap early exit for photos). */
function countColours(image: RawImage, limit: number): number {
  const seen = new Set<number>();
  const { data, channels } = image;
  for (let i = 0; i < data.length; i += channels) {
    let key = 0;
    for (let c = 0; c < channels; c += 1) key = key * 256 + data[i + c]!;
    seen.add(key);
    if (seen.size > limit) break;
  }
  return seen.size;
}
