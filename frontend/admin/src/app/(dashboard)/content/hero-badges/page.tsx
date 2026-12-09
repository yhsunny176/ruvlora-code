'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { HeroBadgesForm } from '@/components/content/hero-badges-form';
import { Button } from '@/components/ui/button';
import { adminHeroBadgesKeys, fetchHeroBadgesSettings } from '@/lib/admin-hero-badges-client';

export default function HeroBadgesPage(): React.JSX.Element {
  const badgesQuery = useQuery({
    queryKey: adminHeroBadgesKeys.badges,
    queryFn: fetchHeroBadgesSettings,
  });

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <h1 className="text-espresso text-2xl font-bold tracking-tight">Hero Badges</h1>
      {badgesQuery.isPending ? (
        <p className="text-walnut flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading badges…
        </p>
      ) : badgesQuery.isError ? (
        <div className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          Couldn’t load the badges.
          <Button variant="outline" size="sm" onClick={() => void badgesQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <HeroBadgesForm initial={badgesQuery.data ?? null} />
      )}
    </div>
  );
}
