import * as React from 'react';
import { Trash2 } from 'lucide-react';
import type { AdminBlockedEntity } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { formatListDate } from '@/lib/product-list-format';

export interface BlocklistTableProps {
  items: readonly AdminBlockedEntity[];
  onRemove: (entry: AdminBlockedEntity) => void;
}

function Reason({ reason }: { reason: string | null }): React.JSX.Element {
  return reason ? (
    <span className="text-espresso break-words">{reason}</span>
  ) : (
    <span className="text-muted">No reason given</span>
  );
}

function RemoveButton({
  entry,
  onRemove,
}: {
  entry: AdminBlockedEntity;
  onRemove: (entry: AdminBlockedEntity) => void;
}): React.JSX.Element {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => onRemove(entry)}
      aria-label={`Remove ${entry.value} from the blocklist`}
    >
      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      Remove
    </Button>
  );
}

/** Blocked phones or IPs: table from `md`, cards below. */
export function BlocklistTable({ items, onRemove }: BlocklistTableProps): React.JSX.Element {
  return (
    <>
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-ledger text-espresso border-b text-sm font-semibold">
              <th scope="col" className="py-3.5 pr-3 pl-4">
                {items[0]?.type === 'ip' ? 'IP Address' : 'Phone'}
              </th>
              <th scope="col" className="px-3 py-3.5">
                Reason
              </th>
              <th scope="col" className="px-3 py-3.5">
                Blocked On
              </th>
              <th scope="col" className="py-3.5 pr-4 pl-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-ledger divide-y">
            {items.map((e) => (
              <tr key={e.id} className="hover:bg-linen/60 transition-colors duration-150">
                <td className="text-espresso py-3 pr-3 pl-4 font-medium break-all tabular-nums">
                  {e.value}
                </td>
                <td className="max-w-md px-3 py-3">
                  <Reason reason={e.reason} />
                </td>
                <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
                  {formatListDate(e.createdAt)}
                </td>
                <td className="py-3 pr-4 pl-3 text-right">
                  <RemoveButton entry={e} onRemove={onRemove} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-ledger divide-y md:hidden">
        {items.map((e) => (
          <li key={e.id} className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-espresso block font-medium break-all tabular-nums">
                  {e.value}
                </span>
                <span className="text-walnut mt-0.5 block text-xs tabular-nums">
                  Blocked {formatListDate(e.createdAt)}
                </span>
              </div>
              <RemoveButton entry={e} onRemove={onRemove} />
            </div>
            <p className="text-sm">
              <Reason reason={e.reason} />
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
