import { notFound } from 'next/navigation';
import { CMS_PAGES } from '@/components/layout/nav-config';

/** Placeholder for website content editors that are not built yet. */
export default async function ContentPage({
  params,
}: {
  params: Promise<{ page: string }>;
}): Promise<React.JSX.Element> {
  const { page } = await params;
  const title = CMS_PAGES[page];
  if (!title) notFound();

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <h1 className="text-espresso text-2xl font-bold tracking-tight">{title}</h1>
      <p className="text-walnut text-sm">This editor is coming soon.</p>
    </div>
  );
}
