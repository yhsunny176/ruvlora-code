import { describe, expect, it } from 'vitest';
import type { AdminCmsPage } from '@ruvlora/shared';
import {
  FOOTER_POLICY_PAGES,
  emptyPageForm,
  pageFormToInput,
  pageToForm,
  policySeedInputs,
} from '@/lib/admin-pages-client';

const page = (overrides: Partial<AdminCmsPage> = {}): AdminCmsPage => ({
  id: '123e4567-e89b-12d3-a456-426614174001',
  title: 'Privacy Policy',
  slug: 'privacy-policy',
  isPublished: false,
  updatedAt: '2026-12-09T10:00:00.000Z',
  contentJson: { type: 'doc', content: [{ type: 'paragraph' }] },
  metaTitle: null,
  metaDescription: 'How we use your data',
  ...overrides,
});

describe('policySeedInputs', () => {
  it('seeds the 5 footer policy slugs as drafts when nothing exists', () => {
    const inputs = policySeedInputs([]);
    expect(inputs.map((i) => i.slug)).toEqual(FOOTER_POLICY_PAGES.map((p) => p.slug));
    expect(inputs.every((i) => i.isPublished === false)).toBe(true);
  });

  it('seeds nothing once any page exists, so a deleted page stays deleted', () => {
    expect(policySeedInputs([page()])).toEqual([]);
  });
});

describe('pageFormToInput', () => {
  it('requires title and a valid slug', () => {
    const result = pageFormToInput({ ...emptyPageForm(), slug: 'Bad Slug' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.title).toBeTruthy();
      expect(result.errors.slug).toBeTruthy();
    }
  });

  it('round-trips a page and turns blank SEO fields into null', () => {
    const result = pageFormToInput(pageToForm(page()));
    expect(result).toEqual({
      ok: true,
      input: {
        title: 'Privacy Policy',
        slug: 'privacy-policy',
        contentJson: { type: 'doc', content: [{ type: 'paragraph' }] },
        isPublished: false,
        metaTitle: null,
        metaDescription: 'How we use your data',
      },
    });
  });

  it('reports content outside the allow-list on the content field', () => {
    const result = pageFormToInput({
      ...pageToForm(page()),
      contentJson: { type: 'doc', content: [{ type: 'codeBlock' }] },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.contentJson).toBeTruthy();
  });
});
