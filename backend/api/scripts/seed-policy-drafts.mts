/**
 * Loads the policy page drafts in docs/policy-drafts/*.md into `cms_pages` as UNPUBLISHED pages.
 *
 *   pnpm --filter @ruvlora/api db:seed:policy-drafts            # write to DATABASE_URL
 *   pnpm --filter @ruvlora/api db:seed:policy-drafts --dry-run  # only convert + validate
 *
 * Never publishes and never overwrites edits: a page is inserted when its slug is missing and
 * updated only while it is an unpublished draft nobody has saved in the admin (the empty
 * placeholder, or a seeded draft never edited). Everything else is skipped.
 *
 * Markdown subset: front matter (title, slug, metaTitle, metaDescription), `## `/`### ` headings,
 * `- ` and `1. ` lists, `> - ` blockquote bullets, paragraphs, `[label](href)` links and
 * `**bold**`. `[CONFIRM: …]` markers are bolded so the owner spots them in the editor.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AdminCmsPageCreateSchema } from '@ruvlora/shared';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const draftsDir = resolve(here, '../../../docs/policy-drafts');
const dryRun = process.argv.includes('--dry-run');

type Inline = { type: 'text'; text: string; marks?: object[] };
type Block = Record<string, unknown>;

function inline(source: string): Inline[] {
  const out: Inline[] = [];
  const token = /\[CONFIRM:[^\]]*\]|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  for (const m of source.matchAll(token)) {
    if (m.index > last) out.push({ type: 'text', text: source.slice(last, m.index) });
    if (m[1])
      out.push({ type: 'text', text: m[1], marks: [{ type: 'link', attrs: { href: m[2] } }] });
    else out.push({ type: 'text', text: m[3] ?? m[0], marks: [{ type: 'bold' }] });
    last = m.index + m[0].length;
  }
  if (last < source.length) out.push({ type: 'text', text: source.slice(last) });
  return out;
}

const para = (text: string): Block => ({ type: 'paragraph', content: inline(text) });
const item = (text: string): Block => ({ type: 'listItem', content: [para(text)] });

function markdownToDoc(body: string): { type: 'doc'; content: Block[] } {
  const content: Block[] = [];
  for (const chunk of body.trim().split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((l) => l.trim());
    const first = lines[0]!;
    if (first.startsWith('### ') || first.startsWith('## ')) {
      const level = first.startsWith('### ') ? 3 : 2;
      content.push({ type: 'heading', attrs: { level }, content: inline(first.slice(level + 1)) });
    } else if (first.startsWith('> ')) {
      const items = lines.map((l) => l.replace(/^>\s*-\s*/, ''));
      content.push({
        type: 'blockquote',
        content: [{ type: 'bulletList', content: items.map(item) }],
      });
    } else if (first.startsWith('- ')) {
      content.push({ type: 'bulletList', content: lines.map((l) => item(l.slice(2))) });
    } else if (/^\d+\. /.test(first)) {
      content.push({
        type: 'orderedList',
        content: lines.map((l) => item(l.replace(/^\d+\. /, ''))),
      });
    } else {
      content.push(para(lines.join(' ')));
    }
  }
  return { type: 'doc', content };
}

function loadDraft(file: string) {
  const raw = readFileSync(resolve(draftsDir, file), 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`${file}: missing front matter`);
  const meta = Object.fromEntries(
    match[1]!
      .split('\n')
      .map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]),
  );
  // Same schema the admin API uses, so a draft that seeds here also saves from the editor.
  return AdminCmsPageCreateSchema.parse({
    title: meta.title,
    slug: meta.slug,
    contentJson: markdownToDoc(match[2]!),
    isPublished: false,
    metaTitle: meta.metaTitle ?? null,
    metaDescription: meta.metaDescription ?? null,
  });
}

const drafts = readdirSync(draftsDir)
  .filter((f) => f.endsWith('.md'))
  .map(loadDraft);
for (const d of drafts) {
  const confirms = JSON.stringify(d.contentJson).match(/\[CONFIRM:/g)?.length ?? 0;
  console.info(
    `ok  ${d.slug}: ${d.contentJson.content.length} blocks, ${confirms} [CONFIRM] markers`,
  );
}
if (drafts.length !== 5) throw new Error(`expected 5 drafts, found ${drafts.length}`);
if (dryRun) process.exit(0);

for (const file of [resolve(here, '../.env'), resolve(here, '../../../.env')]) {
  if (existsSync(file)) process.loadEnvFile(file);
}
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set.');

const EMPTY = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  for (const d of drafts) {
    const values = [d.title, d.slug, JSON.stringify(d.contentJson), d.metaTitle, d.metaDescription];
    const inserted = await client.query(
      `insert into cms_pages (title, slug, content_json, is_published, meta_title, meta_description)
       values ($1, $2, $3, false, $4, $5) on conflict (slug) do nothing`,
      values,
    );
    if (inserted.rowCount) {
      console.info(`inserted ${d.slug}`);
      continue;
    }
    const updated = await client.query(
      // updated_at stays = created_at, so a refreshed draft can be refreshed again until an
      // admin saves it (every admin save bumps updated_at).
      `update cms_pages set title = $1, content_json = $3, meta_title = $4, meta_description = $5
       where slug = $2 and is_published = false
         and (content_json = $6::jsonb or updated_at = created_at)`,
      [...values, EMPTY],
    );
    console.info(
      `${updated.rowCount ? 'filled ' : 'skipped'} ${d.slug}${updated.rowCount ? '' : ' (already edited or published)'}`,
    );
  }
} finally {
  await client.end();
}
