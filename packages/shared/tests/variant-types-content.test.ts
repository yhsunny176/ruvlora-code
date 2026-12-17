import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VARIANT_TYPE_COPY,
  OWNER_ONLY_SITE_CONTENT_KEYS,
  PUBLIC_SITE_CONTENT_KEYS,
  SITE_CONTENT_SCHEMAS,
} from '../src';

const schema = SITE_CONTENT_SCHEMAS.variant_types;

describe('variant_types site content', () => {
  it('accepts the owner-confirmed defaults', () => {
    expect(schema.parse(DEFAULT_VARIANT_TYPE_COPY)).toEqual(DEFAULT_VARIANT_TYPE_COPY);
    expect(DEFAULT_VARIANT_TYPE_COPY.full_presentation).toBe(
      'Original sealed retail bottle in its box.',
    );
  });

  it('trims and allows empty text (type text hidden)', () => {
    expect(
      schema.parse({ full_presentation: '  Sealed  ', tester_unit: '', decant: '   ' }),
    ).toEqual({ full_presentation: 'Sealed', tester_unit: '', decant: '' });
  });

  it('allows 400 characters and rejects 401', () => {
    const ok = { ...DEFAULT_VARIANT_TYPE_COPY, decant: 'a'.repeat(400) };
    expect(schema.safeParse(ok).success).toBe(true);
    expect(schema.safeParse({ ...ok, decant: 'a'.repeat(401) }).success).toBe(false);
  });

  it('requires all three keys', () => {
    expect(schema.safeParse({ full_presentation: '', tester_unit: '' }).success).toBe(false);
  });

  it('is public and editable by owner + manager', () => {
    expect(PUBLIC_SITE_CONTENT_KEYS).toContain('variant_types');
    expect(OWNER_ONLY_SITE_CONTENT_KEYS).not.toContain('variant_types');
  });
});
