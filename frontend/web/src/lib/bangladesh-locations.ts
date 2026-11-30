import { BangladeshPhoneRegex } from '@ruvlora/shared';

export { BANGLADESH_DISTRICTS, DISTRICT_UPAZILAS, getUpazilasForDistrict } from '@ruvlora/shared';

/**
 * Normalizes a Bangladesh mobile phone input (handles pasted `+8801...`, `8801...`,
 * or omitted leading `0` such as `17XXXXXXXX`) into standard `01XXXXXXXXX` format.
 */
export function normalizeBangladeshPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) {
    return '';
  }
  if (cleaned.startsWith('+8801')) {
    return `0${cleaned.slice(4)}`;
  }
  if (cleaned.startsWith('8801')) {
    return `0${cleaned.slice(3)}`;
  }
  if (/^1[3-9]\d{8}$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned;
}

export function isValidBangladeshPhone(raw: string): boolean {
  const normalized = normalizeBangladeshPhone(raw);
  return BangladeshPhoneRegex.test(normalized);
}
