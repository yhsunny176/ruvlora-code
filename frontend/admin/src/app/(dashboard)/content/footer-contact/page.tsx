import { PagesTab } from '@/components/content/pages-tab';

// shortcut: only the Policy pages section exists; R3.2 adds the footer General tab beside it.
export default function FooterContactPage(): React.JSX.Element {
  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <h1 className="text-espresso text-2xl font-bold tracking-tight">Footer &amp; Contact</h1>
      <PagesTab />
    </div>
  );
}
