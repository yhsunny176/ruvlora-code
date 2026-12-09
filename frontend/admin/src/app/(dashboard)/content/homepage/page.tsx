'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { HomepageEditor } from '@/components/content/homepage-editor';
import { Button } from '@/components/ui/button';
import { adminHomepageKeys, fetchHomepageSettings } from '@/lib/admin-homepage-client';

export default function HomepagePage(): React.JSX.Element {
  const homepageQuery = useQuery({
    queryKey: adminHomepageKeys.homepage,
    queryFn: fetchHomepageSettings,
  });

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <h1 className="text-espresso text-2xl font-bold tracking-tight">Homepage</h1>
      {homepageQuery.isPending ? (
        <p className="text-walnut flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading homepage sections…
        </p>
      ) : homepageQuery.isError ? (
        <div className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          Couldn’t load the homepage sections.
          <Button variant="outline" size="sm" onClick={() => void homepageQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <HomepageEditor initial={homepageQuery.data ?? null} />
      )}
    </div>
  );
}
