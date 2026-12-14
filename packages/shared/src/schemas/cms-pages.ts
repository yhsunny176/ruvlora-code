import { z } from 'zod';
import { isSafeLink } from './site-content';

/**
 * Tiptap JSON allow-list for CMS pages: only what the admin editor (StarterKit minus code,
 * code block and horizontal rule) can produce. Unknown node or mark types fail the parse;
 * unknown attrs are stripped. The storefront still renders with a whitelist renderer.
 */
export type TiptapMark =
  { type: 'bold' | 'italic' | 'strike' | 'underline' } | { type: 'link'; attrs: { href: string } };

export type TiptapInline =
  { type: 'text'; text: string; marks?: TiptapMark[] } | { type: 'hardBreak' };

export type TiptapBlock =
  | { type: 'paragraph'; content?: TiptapInline[] }
  | { type: 'heading'; attrs: { level: 2 | 3 }; content?: TiptapInline[] }
  | { type: 'bulletList'; content: TiptapListItem[] }
  | { type: 'orderedList'; attrs?: { start?: number }; content: TiptapListItem[] }
  | { type: 'blockquote'; content: TiptapBlock[] };

export type TiptapListItem = { type: 'listItem'; content: TiptapBlock[] };

export type TiptapDoc = { type: 'doc'; content: TiptapBlock[] };

/** Deepest JSON nesting a page may have (each list or quote level adds 2). Checked before parsing. */
export const CMS_PAGE_MAX_DEPTH = 40;

const isPageLink = (v: string) => isSafeLink(v) || /^(mailto|tel):[^\s]+$/.test(v);

const MarkSchema: z.ZodType<TiptapMark> = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['bold', 'italic', 'strike', 'underline']) }),
  z.object({
    type: z.literal('link'),
    attrs: z.object({
      href: z.string().trim().max(2048).refine(isPageLink, {
        message: 'Links must be a site path, https://, mailto: or tel:',
      }),
    }),
  }),
]) as z.ZodType<TiptapMark>;

const InlineSchema: z.ZodType<TiptapInline> = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('text'),
    text: z.string().min(1).max(10_000),
    marks: z.array(MarkSchema).max(5).optional(),
  }),
  z.object({ type: z.literal('hardBreak') }),
]) as z.ZodType<TiptapInline>;

const inlineContent = z.array(InlineSchema).max(500).optional();

const ListItemSchema: z.ZodType<TiptapListItem> = z.lazy(() =>
  z.object({ type: z.literal('listItem'), content: z.array(BlockSchema).min(1).max(50) }),
);

const BlockSchema: z.ZodType<TiptapBlock> = z.lazy(
  () =>
    z.discriminatedUnion('type', [
      z.object({ type: z.literal('paragraph'), content: inlineContent }),
      z.object({
        type: z.literal('heading'),
        attrs: z.object({ level: z.union([z.literal(2), z.literal(3)]) }),
        content: inlineContent,
      }),
      z.object({
        type: z.literal('bulletList'),
        content: z.array(ListItemSchema).min(1).max(200),
      }),
      z.object({
        type: z.literal('orderedList'),
        attrs: z.object({ start: z.number().int().min(0).max(10_000).optional() }).optional(),
        content: z.array(ListItemSchema).min(1).max(200),
      }),
      z.object({ type: z.literal('blockquote'), content: z.array(BlockSchema).min(1).max(50) }),
    ]) as z.ZodType<TiptapBlock>,
);

function depthOf(value: unknown, depth = 0): number {
  if (depth > CMS_PAGE_MAX_DEPTH) return depth;
  if (Array.isArray(value)) return Math.max(depth, ...value.map((v) => depthOf(v, depth + 1)));
  if (typeof value === 'object' && value !== null) {
    return Math.max(depth, ...Object.values(value).map((v) => depthOf(v, depth + 1)));
  }
  return depth;
}

/** Depth is checked first so a hostile deeply nested body never reaches the recursive parse. */
export const TiptapDocSchema: z.ZodType<TiptapDoc> = z
  .unknown()
  .refine((v) => depthOf(v) <= CMS_PAGE_MAX_DEPTH, { message: 'Content is nested too deeply' })
  .pipe(
    z.object({
      type: z.literal('doc'),
      content: z.array(BlockSchema).max(1000),
    }),
  ) as z.ZodType<TiptapDoc>;

export const CmsPageSlugSchema = z
  .string()
  .trim()
  .min(1, 'Slug is required')
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable();

const pageFields = {
  title: z.string().trim().min(1, 'Title is required').max(255),
  slug: CmsPageSlugSchema,
  contentJson: TiptapDocSchema,
  isPublished: z.boolean(),
  metaTitle: optionalText(255),
  metaDescription: optionalText(320),
};

export const AdminCmsPageCreateSchema = z.object({
  ...pageFields,
  isPublished: pageFields.isPublished.default(false),
  metaTitle: pageFields.metaTitle.default(null),
  metaDescription: pageFields.metaDescription.default(null),
});

/** No defaults, so an update never resets fields it did not send. */
export const AdminCmsPageUpdateSchema = z
  .object(pageFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const AdminCmsPageSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  slug: z.string(),
  isPublished: z.boolean(),
  updatedAt: z.string(),
});

export const AdminCmsPageSchema = AdminCmsPageSummarySchema.extend({
  contentJson: z.unknown(),
  metaTitle: z.string().nullable(),
  metaDescription: z.string().nullable(),
});

export const AdminCmsPageListSchema = z.object({ items: z.array(AdminCmsPageSummarySchema) });

/** Published page as the storefront gets it; render contentJson with a whitelist renderer. */
export const PublicCmsPageSchema = z.object({
  title: z.string(),
  slug: z.string(),
  contentJson: z.unknown(),
  metaTitle: z.string().nullable(),
  metaDescription: z.string().nullable(),
  updatedAt: z.string(),
});

export type AdminCmsPageCreate = z.infer<typeof AdminCmsPageCreateSchema>;
export type AdminCmsPageUpdate = z.infer<typeof AdminCmsPageUpdateSchema>;
export type AdminCmsPageSummary = z.infer<typeof AdminCmsPageSummarySchema>;
export type AdminCmsPage = z.infer<typeof AdminCmsPageSchema>;
export type AdminCmsPageList = z.infer<typeof AdminCmsPageListSchema>;
export type PublicCmsPage = z.infer<typeof PublicCmsPageSchema>;
