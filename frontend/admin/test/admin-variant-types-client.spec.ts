import { describe, expect, it } from 'vitest';
import { DEFAULT_VARIANT_TYPE_COPY } from '@ruvlora/shared';
import { variantTypeCopyToInput } from '@/lib/admin-variant-types-client';

describe('admin variant types client', () => {
  it('trims texts and allows an empty one (hides that block)', () => {
    expect(
      variantTypeCopyToInput({ ...DEFAULT_VARIANT_TYPE_COPY, decant: '  ', tester_unit: ' Hi ' }),
    ).toEqual({
      ok: true,
      input: { ...DEFAULT_VARIANT_TYPE_COPY, decant: '', tester_unit: 'Hi' },
    });
  });

  it('flags only the text over 400 characters', () => {
    const result = variantTypeCopyToInput({
      ...DEFAULT_VARIANT_TYPE_COPY,
      tester_unit: 'x'.repeat(401),
    });
    expect(result).toEqual({ ok: false, errors: { tester_unit: 'At most 400 characters' } });
  });

  it('counts the trimmed length, so 400 chars plus spaces pass', () => {
    const text = ` ${'x'.repeat(400)} `;
    expect(variantTypeCopyToInput({ ...DEFAULT_VARIANT_TYPE_COPY, decant: text }).ok).toBe(true);
  });
});
