import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  AdminCmsPageCreateSchema,
  AdminCmsPageUpdateSchema,
  TiptapDocSchema,
} from '@ruvlora/shared';
import { PagesService } from '../src/modules/content/pages.service';
import { db } from '../src/database';
import { cmsPages } from '../src/database/schema';

const id = '123e4567-e89b-12d3-a456-426614174001';
type Row = typeof cmsPages.$inferSelect;

const doc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Returns' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Call ', marks: [{ type: 'bold' }] },
        {
          type: 'text',
          text: 'us',
          marks: [{ type: 'link', attrs: { href: 'tel:+8801700000000', target: '_blank' } }],
        },
        { type: 'hardBreak' },
      ],
    },
    {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }],
    },
    { type: 'blockquote', content: [{ type: 'paragraph' }] },
  ],
};

const row = (overrides: Partial<Row> = {}): Row => ({
  id,
  title: 'Refund & Returns',
  slug: 'refund-returns',
  contentJson: doc,
  isPublished: true,
  metaTitle: null,
  metaDescription: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-02T00:00:00Z'),
  ...overrides,
});

function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['where', 'limit', 'orderBy']) c[m] = () => c;
  c.returning = () => Promise.resolve(result);
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

describe('TiptapDocSchema allow-list', () => {
  it('accepts what the admin editor produces and strips unknown attrs', () => {
    const parsed = TiptapDocSchema.parse(doc);
    const para = parsed.content[1] as { content: { marks?: { attrs?: object }[] }[] };
    expect(para.content[1]?.marks?.[0]?.attrs).toEqual({ href: 'tel:+8801700000000' });
  });

  it.each([
    ['raw html node', { type: 'html', content: '<script>alert(1)</script>' }],
    ['iframe node', { type: 'iframe', attrs: { src: 'https://evil.example' } }],
    ['code block', { type: 'codeBlock', content: [{ type: 'text', text: 'x' }] }],
    ['h1 heading', { type: 'heading', attrs: { level: 1 } }],
    [
      'javascript link',
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'x',
            marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
          },
        ],
      },
    ],
    [
      'unknown mark',
      { type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'textStyle' }] }] },
    ],
  ])('rejects %s', (_label, block) => {
    expect(TiptapDocSchema.safeParse({ type: 'doc', content: [block] }).success).toBe(false);
  });

  it('rejects a non-doc root and deep nesting', () => {
    expect(TiptapDocSchema.safeParse({ type: 'paragraph', content: [] }).success).toBe(false);
    let block: unknown = { type: 'paragraph' };
    for (let i = 0; i < 200; i++) block = { type: 'blockquote', content: [block] };
    expect(TiptapDocSchema.safeParse({ type: 'doc', content: [block] }).success).toBe(false);
  });

  it('requires a kebab-case slug and never defaults fields on update', () => {
    const base = { title: 'T', contentJson: doc };
    expect(AdminCmsPageCreateSchema.safeParse({ ...base, slug: 'Refund Returns' }).success).toBe(
      false,
    );
    expect(AdminCmsPageCreateSchema.parse({ ...base, slug: 'refund-returns' }).isPublished).toBe(
      false,
    );
    expect(AdminCmsPageUpdateSchema.parse({ title: 'New' })).toEqual({ title: 'New' });
    expect(AdminCmsPageUpdateSchema.safeParse({}).success).toBe(false);
  });
});

describe('PagesService', () => {
  let selectResults: unknown[][];
  let writeResult: () => Promise<unknown>;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    process.env.REVALIDATE_SECRET = 'x'.repeat(24);
    selectResults = [];
    writeResult = () => Promise.resolve([row()]);
    const write = () => ({ ...chain(null), returning: () => writeResult() });
    jest
      .spyOn(db, 'select')
      .mockImplementation((() => ({ from: () => chain(selectResults.shift() ?? []) })) as never);
    jest.spyOn(db, 'insert').mockImplementation((() => ({ values: write })) as never);
    jest
      .spyOn(db, 'update')
      .mockImplementation((() => ({ set: () => ({ where: write }) })) as never);
    jest.spyOn(db, 'delete').mockImplementation((() => ({ where: write })) as never);
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null));
  });

  afterEach(() => {
    delete process.env.REVALIDATE_SECRET;
    jest.restoreAllMocks();
  });

  const service = () => new PagesService();
  const revalidatedTags = () =>
    fetchSpy.mock.calls.map(([url]) => new URL(String(url)).searchParams.get('tag'));

  it('serves a published page without its id', async () => {
    selectResults = [[row()]];
    const page = await service().getPublished('refund-returns');
    expect(page).toMatchObject({ slug: 'refund-returns', updatedAt: '2026-12-02T00:00:00.000Z' });
    expect(page).not.toHaveProperty('id');
  });

  it('404s an unpublished or missing page', async () => {
    selectResults = [[]];
    await expect(service().getPublished('draft-page')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps a duplicate slug to 409 on create and update', async () => {
    writeResult = () => Promise.reject(Object.assign(new Error('dup'), { code: '23505' }));
    const input = AdminCmsPageCreateSchema.parse({ title: 'T', slug: 'terms', contentJson: doc });
    await expect(service().create(input)).rejects.toBeInstanceOf(ConflictException);
    selectResults = [[row()]];
    await expect(service().update(id, { slug: 'terms' })).rejects.toBeInstanceOf(ConflictException);
  });

  it('404s an update to a missing page before writing', async () => {
    selectResults = [[]];
    const updateSpy = jest.spyOn(db, 'update');
    await expect(service().update(id, { title: 'X' })).rejects.toBeInstanceOf(NotFoundException);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('revalidates both the old and new slug on a rename', async () => {
    selectResults = [[row()]];
    writeResult = () => Promise.resolve([row({ slug: 'returns' })]);
    await service().update(id, { slug: 'returns' });
    expect(revalidatedTags()).toEqual(['page:refund-returns', 'page:returns']);
  });

  it('404s deleting a missing page', async () => {
    writeResult = () => Promise.resolve([]);
    await expect(service().remove(id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
