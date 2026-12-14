'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { MenuManager } from '@/components/content/menu-manager';
import { Button } from '@/components/ui/button';
import { adminMenuKeys, fetchMenuSettings } from '@/lib/admin-menu-client';

export default function MenuManagerPage(): React.JSX.Element {
  const menuQuery = useQuery({ queryKey: adminMenuKeys.menu, queryFn: fetchMenuSettings });

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <h1 className="text-espresso text-2xl font-bold tracking-tight">Menu Manager</h1>
      {menuQuery.isPending ? (
        <p className="text-walnut flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading menu…
        </p>
      ) : menuQuery.isError ? (
        <div className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          Couldn’t load the menu.
          <Button variant="outline" size="sm" onClick={() => void menuQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <MenuManager initial={menuQuery.data ?? null} />
      )}
    </div>
  );
}
