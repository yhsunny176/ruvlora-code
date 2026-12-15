'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarClock,
  CircleCheck,
  CircleOff,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  TicketPercent,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AdminCoupon } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { CouponFormDialog } from '@/components/coupons/coupon-form-dialog';
import { CouponsTable } from '@/components/coupons/coupons-table';
import {
  COUPON_TABS,
  adminCouponKeys,
  couponStats,
  deleteAdminCoupon,
  filterCoupons,
  listAdminCoupons,
  setAdminCouponActive,
  type CouponStats,
  type CouponTab,
} from '@/lib/admin-coupons-client';
import { useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const STAT_CARDS: ReadonlyArray<{
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (s: CouponStats) => number;
}> = [
  {
    label: 'Total Coupons',
    icon: TicketPercent,
    tone: 'text-status-info-ink',
    value: (s) => s.total,
  },
  { label: 'Active', icon: CircleCheck, tone: 'text-status-success-ink', value: (s) => s.active },
  {
    label: 'Scheduled',
    icon: CalendarClock,
    tone: 'text-status-warning-ink',
    value: (s) => s.scheduled,
  },
  { label: 'Ended', icon: CircleOff, tone: 'text-status-danger-ink', value: (s) => s.ended },
];

function CouponStatsCards({ stats }: { stats: CouponStats | undefined }): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {STAT_CARDS.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className="bg-paper border-strong rounded-lg border p-1.5">
            <span
              className={cn(
                'flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium',
                card.tone,
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {card.label}
            </span>
            <span className="bg-linen flex min-h-16 items-end rounded-md px-3 pt-5 pb-2.5">
              {stats ? (
                <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                  {card.value(stats)}
                </span>
              ) : (
                <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

type DialogState = { kind: 'form'; coupon?: AdminCoupon } | { kind: 'delete'; coupon: AdminCoupon };

export default function CouponsPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState('');
  const [tab, setTab] = React.useState<CouponTab>('all');
  const [dialog, setDialog] = React.useState<DialogState | null>(null);
  const canEdit = useCan('coupons.edit');
  const [pendingIds, setPendingIds] = React.useState<ReadonlySet<string>>(new Set());

  const couponsQuery = useQuery({ queryKey: adminCouponKeys.all, queryFn: listAdminCoupons });
  const allCoupons = couponsQuery.data;
  const items = React.useMemo(
    () => filterCoupons(allCoupons ?? [], search, tab),
    [allCoupons, search, tab],
  );
  const stats = allCoupons ? couponStats(allCoupons) : undefined;

  const setPending = (id: string, on: boolean): void =>
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const toggleMutation = useMutation({
    mutationFn: ({ coupon, isActive }: { coupon: AdminCoupon; isActive: boolean }) =>
      setAdminCouponActive(coupon.id, isActive),
    onMutate: ({ coupon }) => setPending(coupon.id, true),
    onSuccess: (saved) => {
      queryClient.setQueryData<AdminCoupon[]>(adminCouponKeys.all, (prev) =>
        prev?.map((c) => (c.id === saved.id ? saved : c)),
      );
      toast.success(`${saved.code} ${saved.isActive ? 'activated' : 'deactivated'}.`);
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t change the coupon.')),
    onSettled: (_data, _error, { coupon }) => setPending(coupon.id, false),
  });

  const deleteMutation = useMutation({
    mutationFn: (coupon: AdminCoupon) => deleteAdminCoupon(coupon.id),
    onSuccess: async (_data, coupon) => {
      toast.success(`Coupon ${coupon.code} deleted.`);
      setDialog(null);
      await queryClient.invalidateQueries({ queryKey: adminCouponKeys.all });
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t delete the coupon.')),
  });

  const hasNarrowing = Boolean(search.trim()) || tab !== 'all';

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Coupons</h1>
          <p className="text-walnut mt-1 text-sm">Sales / Coupons</p>
        </div>
        {canEdit ? (
          <Button
            variant="save"
            size="lg"
            className="h-11"
            onClick={() => setDialog({ kind: 'form' })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Coupon
          </Button>
        ) : null}
      </div>

      <CouponStatsCards stats={stats} />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72 lg:w-80">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search coupons by code"
            placeholder="Search coupon, e.g. “EID10”"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-10 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>
        <div
          role="tablist"
          aria-label="Coupon status"
          className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
        >
          {COUPON_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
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
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {couponsQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading coupons"
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : couponsQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load coupons</p>
              <p className="text-walnut text-xs">
                {errorMessage(couponsQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void couponsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <TicketPercent className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">
                {hasNarrowing ? 'No matching coupons' : 'No coupons yet'}
              </h2>
              <p className="text-walnut text-sm">
                {hasNarrowing
                  ? 'Try another code or tab.'
                  : 'Create a coupon and customers can use its code at checkout.'}
              </p>
            </div>
            {hasNarrowing ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setTab('all');
                }}
              >
                Clear search
              </Button>
            ) : canEdit ? (
              <Button variant="save" size="md" onClick={() => setDialog({ kind: 'form' })}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Coupon
              </Button>
            ) : null}
          </div>
        ) : (
          <CouponsTable
            items={items}
            pendingIds={pendingIds}
            onEdit={(coupon) => setDialog({ kind: 'form', coupon })}
            onDelete={(coupon) => setDialog({ kind: 'delete', coupon })}
            onToggleActive={(coupon, isActive) => toggleMutation.mutate({ coupon, isActive })}
          />
        )}
      </div>

      {dialog?.kind === 'form' ? (
        <CouponFormDialog coupon={dialog.coupon} onClose={() => setDialog(null)} />
      ) : null}

      {dialog?.kind === 'delete' ? (
        <Modal
          title={`Delete ${dialog.coupon.code}?`}
          onClose={() => setDialog(null)}
          locked={deleteMutation.isPending}
          className="sm:max-w-md"
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => setDialog(null)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(dialog.coupon)}
              >
                {deleteMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Delete
              </Button>
            </>
          }
        >
          <p className="text-walnut text-sm">
            This coupon has never been used. Deleting it removes it for good; customers who try the
            code will be told it doesn’t exist.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
