import type { Logger } from '@nestjs/common';

/**
 * Asks the storefront to drop its cached data for each tag. Never throws: a failed revalidation
 * must not undo the admin write, the storefront just serves stale data until its cache expires.
 */
export async function revalidateStorefront(tags: string | string[], logger: Logger): Promise<void> {
  const secret = process.env.REVALIDATE_SECRET || '';
  if (!secret) return;
  const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:3000';

  await Promise.all(
    [tags].flat().map(async (tag) => {
      try {
        const res = await fetch(`${storefrontUrl}/api/revalidate?tag=${encodeURIComponent(tag)}`, {
          method: 'POST',
          headers: { 'x-revalidate-secret': secret },
        });
        if (!res.ok) logger.warn(`Storefront revalidation for tag ${tag} answered ${res.status}`);
      } catch {
        logger.warn(`Failed to dispatch storefront revalidation for tag: ${tag}`);
      }
    }),
  );
}
