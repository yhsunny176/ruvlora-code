import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RichText } from '@/components/content/rich-text';
import { fetchCmsPage, parsePolicyDoc, policyContact } from '@/lib/cms-pages';

const text = (t: string, marks?: unknown[]) => ({
  type: 'text',
  text: t,
  ...(marks ? { marks } : {}),
});
const p = (...content: unknown[]) => ({ type: 'paragraph', content });
const h = (level: 2 | 3, t: string) => ({ type: 'heading', attrs: { level }, content: [text(t)] });
const doc = (...content: unknown[]) => ({ type: 'doc', content });

function render(json: unknown): string {
  const parsed = parsePolicyDoc(json);
  if (!parsed) throw new Error('doc did not parse');
  return renderToStaticMarkup(<RichText blocks={parsed.body} sections={parsed.sections} />);
}

describe('parsePolicyDoc', () => {
  it('splits a leading blockquote off as the "At a glance" summary', () => {
    const parsed = parsePolicyDoc(
      doc({ type: 'blockquote', content: [p(text('Short'))] }, p(text('Body'))),
    );
    expect(parsed?.summary).toHaveLength(1);
    expect(parsed?.body).toEqual([p(text('Body'))]);
  });

  it('has no summary when the first block is not a blockquote', () => {
    expect(parsePolicyDoc(doc(p(text('Body'))))?.summary).toBeNull();
  });

  it('numbers top-level H2 sections with unique slug ids', () => {
    const parsed = parsePolicyDoc(
      doc(h(2, 'Returns & Refunds'), h(3, 'Sub'), h(2, 'Returns & Refunds'), h(2, '৳')),
    );
    expect(parsed?.sections).toEqual([
      { id: 'returns-refunds', title: 'Returns & Refunds', number: 1 },
      { id: 'returns-refunds-2', title: 'Returns & Refunds', number: 2 },
      { id: 'section-3', title: '৳', number: 3 },
    ]);
  });

  it('rejects content outside the allow-list', () => {
    expect(parsePolicyDoc(doc({ type: 'script', content: [text('alert(1)')] }))).toBeNull();
    expect(
      parsePolicyDoc(doc({ type: 'image', attrs: { src: 'x', onerror: 'alert(1)' } })),
    ).toBeNull();
    expect(
      parsePolicyDoc(doc(p(text('x', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }])))),
    ).toBeNull();
    expect(parsePolicyDoc('<p>raw html</p>')).toBeNull();
  });
});

describe('RichText', () => {
  it('renders every allowed node and mark', () => {
    const html = render(
      doc(
        h(2, 'One'),
        h(3, 'Sub'),
        p(
          text('b', [{ type: 'bold' }]),
          text('i', [{ type: 'italic' }]),
          text('s', [{ type: 'strike' }]),
          text('u', [{ type: 'underline' }]),
          { type: 'hardBreak' },
        ),
        { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('dot'))] }] },
        {
          type: 'orderedList',
          attrs: { start: 3 },
          content: [{ type: 'listItem', content: [p(text('num'))] }],
        },
        { type: 'blockquote', content: [p(text('quote'))] },
      ),
    );
    expect(html).toContain('<h2 id="one"');
    expect(html).toContain('href="#one"');
    expect(html).toMatch(/<h3[^>]*>Sub<\/h3>/);
    for (const tag of [
      '<strong>b</strong>',
      '<em>i</em>',
      '<s>s</s>',
      '<u>u</u>',
      '<br/>',
      '<ul',
      '<li',
      '<blockquote',
    ]) {
      expect(html).toContain(tag);
    }
    expect(html).toContain('<ol start="3"');
  });

  it('renders links by kind; external ones get rel', () => {
    const html = render(
      doc(
        p(
          text('site', [{ type: 'link', attrs: { href: '/shop' } }]),
          text('ext', [{ type: 'link', attrs: { href: 'https://example.com', onclick: 'x' } }]),
          text('call', [{ type: 'link', attrs: { href: 'tel:+880' } }]),
        ),
      ),
    );
    expect(html).toContain('href="/shop"');
    expect(html).toContain('href="https://example.com" rel="noopener noreferrer"');
    expect(html).toContain('href="tel:+880"');
    expect(html).not.toContain('onclick');
  });

  it('escapes HTML inside text', () => {
    const html = render(doc(p(text('<script>alert(1)</script><img src=x onerror=alert(1)>'))));
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });

  it('drops a link with an unsafe href even if it skipped parsing', () => {
    const blocks = [p(text('bad', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]))];
    const html = renderToStaticMarkup(<RichText blocks={blocks as never} sections={[]} />);
    expect(html).not.toContain('javascript:');
    expect(html).toContain('bad');
  });
});

describe('fetchCmsPage', () => {
  const page = {
    title: 'Privacy Policy',
    slug: 'privacy-policy',
    contentJson: doc(),
    metaTitle: null,
    metaDescription: null,
    updatedAt: '2026-12-09T00:00:00.000Z',
  };
  const respond = (status: number, body: unknown) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status }));

  it('fetches /pages/:slug tagged for revalidation', async () => {
    const fetchImpl = respond(200, page);
    const result = await fetchCmsPage('privacy-policy', { apiBaseUrl: 'http://api', fetchImpl });
    expect(result).toEqual({ ok: true, data: page });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit & { next: { tags: string[] } },
    ];
    expect(url).toBe('http://api/pages/privacy-policy');
    expect(init.next.tags).toContain('page:privacy-policy');
  });

  it('maps 404 to not_found and never calls the API for an invalid slug', async () => {
    expect(
      await fetchCmsPage('nope', { apiBaseUrl: 'http://api', fetchImpl: respond(404, {}) }),
    ).toEqual({
      ok: false,
      error: 'not_found',
    });
    const fetchImpl = respond(200, page);
    expect(await fetchCmsPage('../admin', { apiBaseUrl: 'http://api', fetchImpl })).toEqual({
      ok: false,
      error: 'not_found',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('policyContact', () => {
  it('prefers the support phone, then the footer phone, then the built-in number', () => {
    expect(
      policyContact({ general: { supportPhone: '+880 1711-000000' } } as never).phoneHref,
    ).toBe('tel:+8801711000000');
    expect(policyContact({ footer: { phone: '01800' } } as never).phoneDisplay).toBe('01800');
    expect(policyContact(null)).toEqual({
      phoneDisplay: '+8801751832763',
      phoneHref: 'tel:+8801751832763',
      whatsappHref: null,
    });
  });

  it('uses the WhatsApp link only when one is saved', () => {
    const content = {
      footer: { socialLinks: [{ network: 'whatsapp', url: 'https://wa.me/8801' }] },
    };
    expect(policyContact(content as never).whatsappHref).toBe('https://wa.me/8801');
  });
});
