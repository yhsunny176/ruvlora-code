import * as React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { PublicCmsPage } from '@ruvlora/shared';
import { PolicyLayout } from '@/components/content/policy-layout';
import { RichText } from '@/components/content/rich-text';
import { StorefrontFooter } from '@/components/layout/footer';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { fetchBrandsMenu } from '@/lib/brands-menu';
import { fetchCmsPage, parsePolicyDoc, policyContact } from '@/lib/cms-pages';
import { fetchMenuNavItems, fetchSiteContent } from '@/lib/site-content';

interface ContentPageProps {
  params: Promise<{ slug: string }>;
}

/** One API call per request, shared by `generateMetadata` and the page. */
const loadPage = React.cache(async (slug: string): Promise<PublicCmsPage | null> => {
  const result = await fetchCmsPage(slug);
  if (result.ok) return result.data;
  if (result.error === 'not_found') return null;
  // An outage renders `error.tsx` instead of claiming the page does not exist.
  throw new Error(`CMS page request failed: ${result.error}`);
});

export async function generateMetadata({ params }: ContentPageProps): Promise<Metadata> {
  const page = await loadPage((await params).slug);
  if (!page) return { title: 'Page Not Found' };
  const title = page.metaTitle ?? page.title;
  const description =
    page.metaDescription ??
    `${page.title} for Ruvlora, authentic perfumes in Bangladesh with Cash on Delivery.`;
  return { title, description, openGraph: { title, description } };
}

export default async function ContentPage({
  params,
}: ContentPageProps): Promise<React.JSX.Element> {
  const { slug } = await params;
  const [page, brandsMenu, siteContent] = await Promise.all([
    loadPage(slug),
    fetchBrandsMenu(),
    fetchSiteContent(),
  ]);
  if (!page) notFound();

  const doc = parsePolicyDoc(page.contentJson);
  // The API validates on save, so a failure here means stored data drifted: show the error page.
  if (!doc) throw new Error(`CMS page "${slug}" has content outside the allow-list`);

  return (
    <div className="bg-surface flex min-h-screen flex-col overflow-x-clip">
      <StorefrontHeader className="print:hidden" />
      <MenuNavBar
        items={await fetchMenuNavItems()}
        brandsMenu={brandsMenu}
        className="print:hidden"
      />
      <main className="w-full flex-1">
        <PolicyLayout
          title={page.title}
          updatedAt={page.updatedAt}
          summary={doc.summary}
          sections={doc.sections}
          contact={policyContact(siteContent)}
        >
          <RichText blocks={doc.body} sections={doc.sections} />
        </PolicyLayout>
      </main>
      <StorefrontFooter className="print:hidden" />
    </div>
  );
}
