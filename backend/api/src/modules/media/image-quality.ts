/**
 * Perceptual quality helpers for the media encoder: score a compressed image against its
 * reference (SSIM on luma) and pick the lowest WebP quality that still looks the same.
 * Pure functions; the encoder supplies the pixels and the probe.
 */

/** Greyscale pixels, one byte per pixel, row-major. */
export interface LumaImage {
  readonly data: Uint8Array;
  readonly width: number;
  readonly height: number;
}

/**
 * WebP qualities the search may choose, ascending. The lowest entry is the hard floor: no
 * image is ever saved below it, whatever the score says.
 */
export const QUALITY_LADDER: readonly number[] = [78, 80, 82, 85, 88, 92];

const WINDOW = 8;
const STRIDE = 4;
const C1 = (0.01 * 255) ** 2;
const C2 = (0.03 * 255) ** 2;
/**
 * Windows whose reference variance is below this (std-dev < ~4 grey levels) are flat: blank
 * background or smooth sky. They are skipped, otherwise a mostly-white label image averages out
 * to a near-perfect score while its text is visibly damaged.
 */
const DETAIL_VARIANCE = 16;
/** If under this share of windows has detail, score every window (e.g. a plain gradient). */
const MIN_DETAIL_SHARE = 0.01;

/**
 * Mean SSIM over the detailed 8x8 windows (stride 4) of the reference. 1 means identical; lower
 * means more visible change where it matters (edges, text, texture).
 */
export function ssimLuma(reference: LumaImage, candidate: LumaImage): number {
  if (reference.width !== candidate.width || reference.height !== candidate.height) {
    throw new Error('SSIM needs two images with the same dimensions');
  }
  const { width, height } = reference;
  const a = reference.data;
  const b = candidate.data;
  const n = WINDOW * WINDOW;

  let total = 0;
  let windows = 0;
  let detailTotal = 0;
  let detailWindows = 0;
  for (let y = 0; y + WINDOW <= height; y += STRIDE) {
    for (let x = 0; x + WINDOW <= width; x += STRIDE) {
      let sumA = 0;
      let sumB = 0;
      let sumAA = 0;
      let sumBB = 0;
      let sumAB = 0;
      for (let j = 0; j < WINDOW; j += 1) {
        const row = (y + j) * width + x;
        for (let i = 0; i < WINDOW; i += 1) {
          const va = a[row + i]!;
          const vb = b[row + i]!;
          sumA += va;
          sumB += vb;
          sumAA += va * va;
          sumBB += vb * vb;
          sumAB += va * vb;
        }
      }
      const meanA = sumA / n;
      const meanB = sumB / n;
      const varA = (sumAA - n * meanA * meanA) / (n - 1);
      const varB = (sumBB - n * meanB * meanB) / (n - 1);
      const cov = (sumAB - n * meanA * meanB) / (n - 1);
      const ssim =
        ((2 * meanA * meanB + C1) * (2 * cov + C2)) /
        ((meanA * meanA + meanB * meanB + C1) * (varA + varB + C2));
      total += ssim;
      windows += 1;
      if (varA >= DETAIL_VARIANCE) {
        detailTotal += ssim;
        detailWindows += 1;
      }
    }
  }
  // Images smaller than one window cannot be scored; treat them as unchanged only if identical.
  if (windows === 0) return a.every((value, index) => value === b[index]) ? 1 : 0;
  if (detailWindows >= Math.max(1, windows * MIN_DETAIL_SHARE)) return detailTotal / detailWindows;
  return total / windows;
}

export interface QualityChoice {
  /** Chosen WebP quality from `QUALITY_LADDER`. */
  readonly quality: number;
  /** Score at the chosen quality, when it was probed. */
  readonly score: number | null;
  /** False when even the highest ladder quality missed the target. */
  readonly passed: boolean;
  /** Qualities probed, in order (for logging and tests). */
  readonly probes: readonly number[];
}

/**
 * Binary-searches `QUALITY_LADDER` for the lowest quality whose score meets `target`, assuming
 * the score rises with quality. Uses at most 3 probes for the 6-step ladder. When nothing
 * passes, returns the highest quality.
 */
export async function findQuality(
  probe: (quality: number) => Promise<number>,
  target: number,
  ladder: readonly number[] = QUALITY_LADDER,
): Promise<QualityChoice> {
  const scores = new Map<number, number>();
  const probes: number[] = [];
  let low = 0;
  let high = ladder.length; // `high === ladder.length` means "none passed yet"

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const quality = ladder[middle]!;
    const score = await probe(quality);
    probes.push(quality);
    scores.set(quality, score);
    if (score >= target) high = middle;
    else low = middle + 1;
  }

  if (low >= ladder.length) {
    const best = ladder[ladder.length - 1]!;
    return { quality: best, score: scores.get(best) ?? null, passed: false, probes };
  }
  const quality = ladder[low]!;
  return { quality, score: scores.get(quality) ?? null, passed: true, probes };
}
