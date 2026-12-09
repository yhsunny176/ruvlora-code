import {
  AdminCmsPageCreateSchema,
  AdminCmsPageListSchema,
  AdminCmsPageSchema,
  type AdminCmsPage,
  type AdminCmsPageCreate,
  type AdminCmsPageSummary,
  type AdminCmsPageUpdate,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const adminPageKeys = {
  all: ['admin', 'pages'] as const,
  detail: (id: string) => ['admin', 'pages', id] as const,
};

function parseOrThrow<T>(
  schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } },
  value: unknown,
  what: string,
): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new Error(`The server sent ${what} in an unexpected format.`);
}

export async function listAdminPages(): Promise<AdminCmsPageSummary[]> {
  const data = await adminApiFetch<unknown>('/admin/pages');
  return parseOrThrow(AdminCmsPageListSchema, data, 'the page list').items;
}

export async function getAdminPage(id: string): Promise<AdminCmsPage> {
  const data = await adminApiFetch<unknown>(`/admin/pages/${id}`);
  return parseOrThrow(AdminCmsPageSchema, data, 'the page');
}

export async function createAdminPage(input: AdminCmsPageCreate): Promise<AdminCmsPage> {
  const data = await adminApiFetch<unknown>('/admin/pages', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return parseOrThrow(AdminCmsPageSchema, data, 'the page');
}

export async function updateAdminPage(
  id: string,
  input: AdminCmsPageUpdate,
): Promise<AdminCmsPage> {
  const data = await adminApiFetch<unknown>(`/admin/pages/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return parseOrThrow(AdminCmsPageSchema, data, 'the page');
}

export async function deleteAdminPage(id: string): Promise<void> {
  await adminApiFetch<unknown>(`/admin/pages/${id}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Seeding
// ---------------------------------------------------------------------------

/** The storefront footer's Information links; their pages start as empty drafts. */
export const FOOTER_POLICY_PAGES = [
  { slug: 'refund-returns', title: 'Refund & Returns' },
  { slug: 'shipping-details', title: 'Shipping Details' },
  { slug: 'cancellation-policy', title: 'Cancellation Policy' },
  { slug: 'privacy-policy', title: 'Privacy Policy' },
  { slug: 'terms-and-conditions', title: 'Terms & Conditions' },
] as const;

export const EMPTY_PAGE_DOC = { type: 'doc', content: [{ type: 'paragraph' }] };

/** Drafts to create on first open: only when no page exists, so deleting one is respected. */
export function policySeedInputs(existing: readonly unknown[]): AdminCmsPageCreate[] {
  if (existing.length > 0) return [];
  return FOOTER_POLICY_PAGES.map((p) => ({
    ...p,
    contentJson: EMPTY_PAGE_DOC as AdminCmsPageCreate['contentJson'],
    isPublished: false,
    metaTitle: null,
    metaDescription: null,
  }));
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

export interface PageFormValues {
  title: string;
  slug: string;
  contentJson: Record<string, unknown>;
  isPublished: boolean;
  metaTitle: string;
  metaDescription: string;
}

export type PageFormField = keyof PageFormValues;

/** Recommended lengths for search snippets (the API allows up to 255 / 320). */
export const META_TITLE_TARGET = 60;
export const META_DESCRIPTION_TARGET = 160;

export const emptyPageForm = (): PageFormValues => ({
  title: '',
  slug: '',
  contentJson: EMPTY_PAGE_DOC,
  isPublished: false,
  metaTitle: '',
  metaDescription: '',
});

export function pageToForm(page: AdminCmsPage): PageFormValues {
  return {
    title: page.title,
    slug: page.slug,
    contentJson: (page.contentJson as Record<string, unknown> | null) ?? EMPTY_PAGE_DOC,
    isPublished: page.isPublished,
    metaTitle: page.metaTitle ?? '',
    metaDescription: page.metaDescription ?? '',
  };
}

export type PageFormResult =
  | { ok: true; input: AdminCmsPageCreate }
  | { ok: false; errors: Partial<Record<PageFormField, string>> };

/** Parses the form with the same shared allow-list the API applies. */
export function pageFormToInput(form: PageFormValues): PageFormResult {
  const parsed = AdminCmsPageCreateSchema.safeParse(form);
  if (parsed.success) return { ok: true, input: parsed.data };

  const errors: Partial<Record<PageFormField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && field in form && !errors[field as PageFormField]) {
      errors[field as PageFormField] =
        field === 'contentJson'
          ? 'The content has formatting the storefront can’t show. Remove it and try again.'
          : issue.message;
    }
  }
  return { ok: false, errors };
}
