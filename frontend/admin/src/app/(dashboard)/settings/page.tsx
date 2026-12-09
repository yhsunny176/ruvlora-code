'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { DeliveryZonesTab } from '@/components/settings/delivery-zones-tab';
import { RedirectsTab } from '@/components/settings/redirects-tab';
import { GeneralForm } from '@/components/settings/general-form';
import { SeoTab } from '@/components/settings/seo-tab';
import { Button } from '@/components/ui/button';
import {
  SETTINGS_TABS,
  adminSettingsKeys,
  fetchGeneralSettings,
  fetchSeoSettings,
  settingsTabFrom,
} from '@/lib/admin-settings-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

function SettingsContent(): React.JSX.Element | null {
  const router = useRouter();
  const tab = settingsTabFrom(useSearchParams().get('tab'));
  const { role, isLoading: sessionLoading } = useAdminSession();
  const isOwner = role === 'owner';

  // The sidebar hides Settings from managers and staff; a typed URL lands them on the dashboard.
  React.useEffect(() => {
    if (!sessionLoading && !isOwner) router.replace('/');
  }, [sessionLoading, isOwner, router]);

  const generalQuery = useQuery({
    queryKey: adminSettingsKeys.general,
    queryFn: fetchGeneralSettings,
    enabled: isOwner && tab === 'general',
  });
  const seoQuery = useQuery({
    queryKey: adminSettingsKeys.seo,
    queryFn: fetchSeoSettings,
    enabled: isOwner && tab === 'seo',
  });
  const formQuery = tab === 'seo' ? seoQuery : generalQuery;

  if (sessionLoading || !isOwner) return null;

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 sm:px-8 sm:py-7">
      <h1 className="text-espresso text-2xl font-bold tracking-tight">Settings</h1>

      <div
        role="tablist"
        aria-label="Settings sections"
        className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
      >
        {SETTINGS_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => router.replace(`/settings?tab=${t.id}`, { scroll: false })}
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

      <div role="tabpanel" aria-label={SETTINGS_TABS.find((t) => t.id === tab)?.label}>
        {tab === 'delivery' ? (
          <DeliveryZonesTab />
        ) : tab === 'redirects' ? (
          <RedirectsTab />
        ) : formQuery.isPending ? (
          <p className="text-walnut flex items-center gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading settings…
          </p>
        ) : formQuery.isError ? (
          <div className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            Couldn’t load the settings.
            <Button variant="outline" size="sm" onClick={() => void formQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : tab === 'seo' ? (
          <SeoTab initial={seoQuery.data ?? null} />
        ) : (
          <GeneralForm initial={generalQuery.data ?? null} />
        )}
      </div>
    </div>
  );
}

export default function SettingsPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={null}>
      <SettingsContent />
    </React.Suspense>
  );
}
