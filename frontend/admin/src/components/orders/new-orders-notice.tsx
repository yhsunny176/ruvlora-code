'use client';

import * as React from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface NewOrdersNoticeProps {
  count: number;
  /** Reload the list and mark these orders as seen. */
  onShow: () => void;
}

/**
 * Non-blocking "N new orders" bar for the Orders page. It never reloads the list by itself,
 * so an admin in the middle of selecting or reading rows is not interrupted.
 * The live region is always mounted so screen readers announce new counts.
 */
export function NewOrdersNotice({ count, onShow }: NewOrdersNoticeProps): React.JSX.Element {
  const label = `${count} new ${count === 1 ? 'order' : 'orders'}`;
  return (
    <div role="status" aria-live="polite">
      {count > 0 ? (
        <div className="border-ledger bg-paper flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3">
          <p className="text-espresso inline-flex items-center gap-2.5 text-sm font-medium">
            <span className="bg-btn-blue h-2 w-2 shrink-0 rounded-full" aria-hidden="true" />
            {label} from the storefront
          </p>
          <Button variant="outline" size="sm" onClick={onShow}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Show {count === 1 ? 'it' : 'them'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
