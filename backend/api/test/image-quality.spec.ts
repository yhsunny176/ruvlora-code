import sharp from 'sharp';
import {
  QUALITY_LADDER,
  findQuality,
  ssimLuma,
  type LumaImage,
} from '../src/modules/media/image-quality';

function gradient(width: number, height: number): LumaImage {
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data[y * width + x] = Math.round((x / width) * 200 + 20);
  }
  return { data, width, height };
}

function withNoise(image: LumaImage, amplitude: number, seed = 7): LumaImage {
  let state = seed;
  const random = (): number => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
  const data = new Uint8Array(image.data.length);
  for (let i = 0; i < data.length; i += 1) {
    const noisy = image.data[i]! + Math.round((random() - 0.5) * 2 * amplitude);
    data[i] = Math.max(0, Math.min(255, noisy));
  }
  return { ...image, data };
}

describe('ssimLuma', () => {
  it('scores identical images as 1', () => {
    const image = gradient(64, 48);
    expect(ssimLuma(image, image)).toBeCloseTo(1, 6);
  });

  it('drops as the candidate gets noisier', () => {
    const image = gradient(64, 48);
    const light = ssimLuma(image, withNoise(image, 4));
    const heavy = ssimLuma(image, withNoise(image, 30));
    expect(light).toBeLessThan(1);
    expect(heavy).toBeLessThan(light);
  });

  it('judges an image by its detailed areas, not its blank background', () => {
    // 90 % flat white, with a detailed strip that the candidate blurs away.
    const width = 80;
    const height = 80;
    const reference = new Uint8Array(width * height).fill(255);
    const candidate = new Uint8Array(width * height).fill(255);
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < width; x += 1) {
        reference[y * width + x] = (x + y) % 2 === 0 ? 20 : 230;
        candidate[y * width + x] = 125;
      }
    }
    const score = ssimLuma({ data: reference, width, height }, { data: candidate, width, height });
    expect(score).toBeLessThan(0.5);
  });

  it('refuses to compare images of different sizes', () => {
    expect(() => ssimLuma(gradient(64, 48), gradient(32, 48))).toThrow(/same dimensions/);
  });
});

describe('findQuality', () => {
  it('returns the lowest ladder quality that meets the target, in at most 3 probes', async () => {
    const probed: number[] = [];
    // Pretend quality q scores q/100: target 0.84 is first met at 85.
    const result = await findQuality(async (quality) => {
      probed.push(quality);
      return quality / 100;
    }, 0.84);
    expect(result.quality).toBe(85);
    expect(result.passed).toBe(true);
    expect(probed.length).toBeLessThanOrEqual(3);
  });

  it('falls back to the highest quality when nothing meets the target', async () => {
    const result = await findQuality(async () => 0.5, 0.99);
    expect(result.quality).toBe(Math.max(...QUALITY_LADDER));
    expect(result.passed).toBe(false);
  });

  it('never goes below the floor of the ladder', async () => {
    const result = await findQuality(async () => 1, 0.9);
    expect(result.quality).toBe(Math.min(...QUALITY_LADDER));
    expect(Math.min(...QUALITY_LADDER)).toBeGreaterThanOrEqual(78);
  });
});

describe('quality search on real encodes', () => {
  async function luma(buffer: Buffer): Promise<LumaImage> {
    const { data, info } = await sharp(buffer)
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  }

  async function chosenQuality(source: Buffer): Promise<number> {
    const reference = await luma(source);
    const result = await findQuality(async (quality) => {
      const encoded = await sharp(source).webp({ quality, effort: 4 }).toBuffer();
      return ssimLuma(reference, await luma(encoded));
    }, 0.985);
    return result.quality;
  }

  it('gives fine texture a higher quality than a smooth gradient', async () => {
    const smooth = await sharp({
      create: { width: 480, height: 320, channels: 3, background: '#b48a5a' },
    })
      .composite([
        {
          input: Buffer.from(
            '<svg width="480" height="320"><defs><radialGradient id="g"><stop offset="0" stop-color="#f3e3cf"/><stop offset="1" stop-color="#5a3a22"/></radialGradient></defs><rect width="480" height="320" fill="url(#g)"/></svg>',
          ),
        },
      ])
      .png()
      .toBuffer();
    // Subtle grain (fabric, skin, frosted glass) is what WebP smooths away first.
    const texture = await sharp(Buffer.from(withNoise(gradient(480, 320), 25).data), {
      raw: { width: 480, height: 320, channels: 1 },
    })
      .png()
      .toBuffer();

    const smoothQuality = await chosenQuality(smooth);
    const textureQuality = await chosenQuality(texture);
    expect(textureQuality).toBeGreaterThan(smoothQuality);
  }, 30_000);
});
