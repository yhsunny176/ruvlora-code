import {
  CmsPageSlugSchema,
  PublicCmsPageSchema,
  TiptapDocSchema,
  type PublicCmsPage,
  type PublicSiteContent,
  type TiptapBlock,
  type TiptapInline,
} from '@ruvlora/shared';
import { getJson, type CatalogFetchOptions, type CatalogResult } from '@/lib/catalog-api';

/** Published CMS page; an invalid slug is `not_found` without calling the API. */
export function fetchCmsPage(
  slug: string,
  options: CatalogFetchOptions = {},
): Promise<CatalogResult<PublicCmsPage>> {
  if (!CmsPageSlugSchema.safeParse(slug).success || slug !== slug.trim()) {
    return Promise.resolve({ ok: false, error: 'not_found' });
  }
  return getJson(`/pages/${slug}`, PublicCmsPageSchema, ['pages', `page:${slug}`], options);
}

export interface PolicySection {
  id: string;
  title: string;
  number: number;
}

export interface PolicyDoc {
  /** Content of a leading blockquote, shown as the "At a glance" box. */
  summary: TiptapBlock[] | null;
  body: TiptapBlock[];
  /** One entry per top-level H2 in `body`, in order. */
  sections: PolicySection[];
}

export const inlineText = (content: TiptapInline[] = []): string =>
  content.map((n) => (n.type === 'text' ? n.text : ' ')).join('');

/** Re-checks the stored JSON against the shared allow-list; `null` if anything is outside it. */
export function parsePolicyDoc(json: unknown): PolicyDoc | null {
  const parsed = TiptapDocSchema.safeParse(json);
  if (!parsed.success) return null;

  const blocks = parsed.data.content;
  const hasSummary = blocks[0]?.type === 'blockquote';
  const body = hasSummary ? blocks.slice(1) : blocks;

  const used = new Set<string>();
  const sections: PolicySection[] = [];
  for (const block of body) {
    if (block.type !== 'heading' || block.attrs.level !== 2) continue;
    const title = inlineText(block.content).trim();
    const number = sections.length + 1;
    const base =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || `section-${number}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    sections.push({ id, title, number });
  }

  return { summary: blocks[0]?.type === 'blockquote' ? blocks[0].content : null, body, sections };
}

export interface PolicyContact {
  phoneDisplay: string;
  phoneHref: string;
  whatsappHref: string | null;
}

// Same as the footer's number; footer.tsx is a client module, so its constants can't be read here.
const FALLBACK_PHONE = '+8801751832763';

/** Support phone (Settings > General), else footer phone, else the built-in number. */
export function policyContact(content: PublicSiteContent | null): PolicyContact {
  const phone = content?.general?.supportPhone ?? content?.footer?.phone ?? FALLBACK_PHONE;
  const whatsapp = content?.footer?.socialLinks?.find((s) => s.network === 'whatsapp');
  return {
    phoneDisplay: phone,
    phoneHref: `tel:${phone.replace(/[^\d+]/g, '')}`,
    whatsappHref: whatsapp?.url ?? null,
  };
}
