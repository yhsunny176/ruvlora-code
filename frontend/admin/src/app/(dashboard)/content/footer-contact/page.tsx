'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { FooterForm } from '@/components/content/footer-form';
import { PagesTab } from '@/components/content/pages-tab';
import { Button } from '@/components/ui/button';
import { adminFooterKeys, fetchFooterSettings } from '@/lib/admin-footer-client';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'general', label: 'General' },
  { id: 'pages', label: 'Policy Pages' },
] as const;

function FooterContactContent(): React.JSX.Element {
  const router = useRouter();
  const tab = useSearchParams().get('tab') === 'pages' ? 'pages' : 'general';
  const footerQuery = useQuery({
    queryKey: adminFooterKeys.footer,
    queryFn: fetchFooterSettings,
    enabled: tab === 'general',
  });

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <h1 className="text-espresso text-2xl font-bold tracking-tight">Footer &amp; Contact</h1>

      <div
        role="tablist"
        aria-label="Footer and contact sections"
        className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => router.replace(`/content/footer-contact?tab=${t.id}`, { scroll: false })}
            className={cn(
              'focus-visible:ring-focus-ring h-8 shrink-0 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
              tab === t.id
                ? 'bg-paper text-espresso font-medium shadow-sm'
                : 'text-walnut hover:text-espresso',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={TABS.find((t) => t.id === tab)?.label}>
        {tab === 'pages' ? (
          <PagesTab />
        ) : footerQuery.isPending ? (
          <p className="text-walnut flex items-center gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading footer…
          </p>
        ) : footerQuery.isError ? (
          <div className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            Couldn’t load the footer.
            <Button variant="outline" size="sm" onClick={() => void footerQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : (
          <FooterForm initial={footerQuery.data ?? null} />
        )}
      </div>
    </div>
  );
}

export default function FooterContactPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={null}>
      <FooterContactContent />
    </React.Suspense>
  );
}
