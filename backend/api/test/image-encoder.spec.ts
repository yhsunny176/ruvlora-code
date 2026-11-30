import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { SIZE_PRESETS, encodeImage } from '../src/modules/media/image-encoder';
import { QUALITY_LADDER } from '../src/modules/media/image-quality';

const PHOTO = readFileSync(join(__dirname, 'fixtures', 'photo.webp')); // 2752 x 1536 real photo

async function size(buffer: Buffer): Promise<{ width: number; height: number; format: string }> {
  const meta = await sharp(buffer).metadata();
  return { width: meta.width!, height: meta.height!, format: meta.format! };
}

describe('encodeImage', () => {
  jest.setTimeout(60_000);

  it('keeps the exact uploaded dimensions in the master and makes product copies', async () => {
    const input = await sharp(PHOTO).resize(1800, 1005).jpeg({ quality: 92 }).toBuffer();
    const result = await encodeImage(sharp, input, 'products');

    expect(await size(result.master!.buffer)).toEqual({
      width: 1800,
      height: 1005,
      format: 'webp',
    });
    expect(result.tiers.thumb.width).toBe(SIZE_PRESETS.products.thumb);
    expect(result.tiers.card.width).toBe(SIZE_PRESETS.products.card);
    expect(result.tiers.full.width).toBe(SIZE_PRESETS.products.full);
    expect(await size(result.tiers.full.buffer)).toMatchObject({ width: 1200, format: 'webp' });
    expect(result.width).toBe(1800);
    expect(result.height).toBe(1005);
  });

  it('makes banner copies up to 2560 px', async () => {
    const result = await encodeImage(sharp, PHOTO, 'banners');
    expect([result.tiers.thumb.width, result.tiers.card.width, result.tiers.full.width]).toEqual([
      640, 1280, 2560,
    ]);
    expect(result.master!.width).toBe(2752);
  });

  it('never upscales a small image', async () => {
    const small = await sharp(PHOTO).resize(500).png().toBuffer();
    const result = await encodeImage(sharp, small, 'products');
    expect(result.tiers.thumb.width).toBe(150);
    expect(result.tiers.card.width).toBe(500);
    expect(result.tiers.full.width).toBe(500);
    expect(result.master!.width).toBe(500);
  });

  it('turns a sideways phone photo upright using its EXIF orientation', async () => {
    // Stored 300 wide x 200 tall, EXIF says "rotate 90°": it should come out 200 x 300.
    const sideways = await sharp(PHOTO)
      .resize(300, 200, { fit: 'fill' })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const result = await encodeImage(sharp, sideways, 'products');
    expect(result.width).toBe(200);
    expect(result.height).toBe(300);
    expect(await size(result.master!.buffer)).toMatchObject({ width: 200, height: 300 });
  });

  it('strips EXIF and other metadata from every output', async () => {
    const withExif = await sharp(PHOTO)
      .resize(800)
      .jpeg()
      .withExif({ IFD0: { Copyright: 'camera', Artist: 'someone' } })
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const result = await encodeImage(sharp, withExif, 'products');
    for (const buffer of [result.master!.buffer, result.tiers.full.buffer]) {
      expect((await sharp(buffer).metadata()).exif).toBeUndefined();
    }
  });

  // The savings target (-25 % or more) depends on QUALITY_TARGET, which the owner sets at
  // Checkpoint A after a visual review; this test only guards "never worse than before".
  it('is never bigger than the old fixed q90 encode and meets the quality target', async () => {
    const input = await sharp(PHOTO).resize(1600).jpeg({ quality: 95 }).toBuffer();
    const result = await encodeImage(sharp, input, 'products');
    const oldFull = await sharp(input)
      .resize(1200, null, { withoutEnlargement: true, fit: 'inside' })
      .webp({ quality: 90, effort: 4 })
      .toBuffer();

    expect(QUALITY_LADDER).toContain(result.quality);
    expect(result.passed).toBe(true);
    expect(result.tiers.full.bytes).toBeLessThan(oldFull.length);
  });

  it('uses lossless for flat graphics with transparency when that is smaller', async () => {
    const logo = await sharp({
      create: { width: 600, height: 300, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        {
          input: Buffer.from(
            '<svg width="600" height="300"><rect x="40" y="60" width="520" height="180" rx="20" fill="#26150e"/><circle cx="150" cy="150" r="60" fill="#c9a227"/></svg>',
          ),
        },
      ])
      .png()
      .toBuffer();
    const result = await encodeImage(sharp, logo, 'brands');
    expect(result.lossless).toBe(true);
    expect((await sharp(result.tiers.full.buffer).metadata()).hasAlpha).toBe(true);
  });

  it('keeps photos lossy', async () => {
    const result = await encodeImage(sharp, PHOTO, 'products');
    expect(result.lossless).toBe(false);
  });

  it('reports sizes and timing for the admin and logs', async () => {
    const result = await encodeImage(sharp, PHOTO, 'products');
    expect(result.originalBytes).toBe(PHOTO.length);
    expect(result.tiers.card.bytes).toBe(result.tiers.card.buffer.length);
    expect(result.master!.bytes).toBe(result.master!.buffer.length);
    expect(result.durationMs).toBeGreaterThan(0);
  });

  it('can skip the master copy', async () => {
    const result = await encodeImage(sharp, PHOTO, 'products', { includeMaster: false });
    expect(result.master).toBeNull();
  });

  it('rejects a corrupt file', async () => {
    await expect(encodeImage(sharp, Buffer.from('not an image'), 'products')).rejects.toThrow();
  });
});
