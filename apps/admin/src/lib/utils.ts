import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats an amount in Bangladeshi Taka (BDT) per SPEC-admin-pages §3:
 * e.g. 1250 -> "৳1,250", 1250.5 -> "৳1,250.50" (no decimals unless non-zero).
 */
export function formatBdt(amount: number | string): string {
  const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(numeric)) {
    return '৳0';
  }
  const hasFraction = Math.abs(numeric % 1) > 0.001;
  const formatted = new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(numeric);
  return `৳${formatted}`;
}

/**
 * Normalizes and formats a Bangladesh phone number for display (`+880 1XXX-XXXXXX`)
 * and returns a clean `tel:` href (`tel:+8801XXXXXXXXX`).
 */
export function formatBdPhone(rawPhone: string): {
  display: string;
  telHref: string;
} {
  const digits = rawPhone.replace(/\D/g, '');
  let local = digits;
  if (digits.startsWith('880') && digits.length === 13) {
    local = digits.slice(3);
  } else if (digits.startsWith('0') && digits.length === 11) {
    local = digits.slice(1);
  }

  if (local.length === 10 && local.startsWith('1')) {
    const normalized = `+880${local}`;
    const display = `+880 ${local.slice(0, 4)}-${local.slice(4)}`;
    return { display, telHref: `tel:${normalized}` };
  }

  const fallback = rawPhone.trim();
  return { display: fallback, telHref: `tel:${fallback}` };
}
