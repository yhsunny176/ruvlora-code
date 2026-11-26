import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats cart item count badge label to match `menu.jpg` ("3 Items", "1 Item", "0 Items").
 */
export function formatCartItemsLabel(count: number): string {
  const safeCount = Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
  return `${safeCount} ${safeCount === 1 ? 'Item' : 'Items'}`;
}
