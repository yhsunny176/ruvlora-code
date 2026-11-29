import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type SharpFactory from 'sharp';

export type Sharp = typeof SharpFactory;
type SharpModule = Sharp | { default: Sharp };

const logger = new Logger('SharpLoader');

/**
 * Loads `sharp` on first use instead of at startup. sharp needs a platform-specific native
 * binary; if a host is missing it (e.g. a serverless bundle), only image processing fails
 * with a 503 rather than the whole API failing to boot. Node's module cache makes repeat
 * calls cheap.
 */
export async function loadSharp(
  importer: () => Promise<SharpModule> = () => import('sharp') as Promise<SharpModule>,
): Promise<Sharp> {
  try {
    const mod = await importer();
    return typeof mod === 'function' ? mod : mod.default;
  } catch (error) {
    logger.error(
      `Image processing library failed to load: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw new ServiceUnavailableException('Image processing is not available on this server.');
  }
}
