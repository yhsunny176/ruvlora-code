'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import type { PermissionKey, RolePermissions } from '@ruvlora/shared';
import { PermissionsMatrix } from '@/components/permissions/permissions-matrix';
import { Button } from '@/components/ui/button';
import {
  getRolePermissions,
  permissionKeys,
  permissionLabel,
  sameRoleLists,
  saveRolePermissions,
  togglePermission,
  type GrantableRoleName,
} from '@/lib/permissions-client';
import { useAdminSession } from '@/lib/use-admin-session';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const ROLE_LABEL: Record<GrantableRoleName, string> = { manager: 'Manager', staff: 'Staff' };

function PermissionsContent(): React.JSX.Element | null {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { role, isLoading: sessionLoading } = useAdminSession();
  const isOwner = role === 'owner';
  const [draft, setDraft] = React.useState<RolePermissions | null>(null);
  const [note, setNote] = React.useState('');

  // Managers and staff never see this page; a typed URL lands them on the dashboard.
  React.useEffect(() => {
    if (!sessionLoading && !isOwner) router.replace('/');
  }, [sessionLoading, isOwner, router]);

  const query = useQuery({
    queryKey: permissionKeys.all,
    queryFn: getRolePermissions,
    enabled: isOwner,
  });
  const saved = query.data;
  const current = draft ?? saved;
  const dirty = Boolean(saved && draft && !sameRoleLists(saved, draft));

  React.useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const mutation = useMutation({
    mutationFn: saveRolePermissions,
    onSuccess: async () => {
      toast.success('Permissions saved. They apply within a minute.');
      setNote('');
      await queryClient.invalidateQueries({ queryKey: permissionKeys.all });
      setDraft(null);
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t save the permissions.')),
  });

  if (sessionLoading || !isOwner) return null;

  const onToggle = (r: GrantableRoleName, key: PermissionKey, on: boolean) => {
    if (!current) return;
    const before = current[r] as readonly PermissionKey[];
    const after = togglePermission(before, key, on);
    const extra = (
      on ? after.filter((k) => !before.includes(k)) : before.filter((k) => !after.includes(k))
    )
      .filter((k) => k !== key)
      .map(permissionLabel);
    setNote(
      extra.length
        ? `${ROLE_LABEL[r]}: also ${on ? 'turned on' : 'turned off'} ${extra.join(', ')}.`
        : '',
    );
    setDraft({ ...current, [r]: after });
  };

  const discard = () => {
    setDraft(null);
    setNote('');
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 sm:px-8 sm:py-7">
      <div>
        <h1 className="text-espresso text-2xl font-bold tracking-tight">Roles & Permissions</h1>
        <p className="text-walnut mt-1 text-sm">
          What managers and staff can do. The owner can always do everything. Changes apply within a
          minute of saving.
        </p>
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {query.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading permissions"
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : query.isError || !current ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load the permissions</p>
              <p className="text-walnut text-xs">
                {errorMessage(query.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : (
          <PermissionsMatrix value={current} disabled={mutation.isPending} onToggle={onToggle} />
        )}
      </div>

      {current ? (
        <div className="border-ledger bg-paper sticky bottom-16 z-10 flex flex-wrap items-center justify-end gap-3 border-t py-3 lg:bottom-0">
          <p
            className="text-walnut min-w-0 basis-full text-xs sm:flex-1 sm:basis-0"
            role="status"
            aria-live="polite"
          >
            {note || (dirty ? 'You have unsaved changes.' : '')}
          </p>
          <Button
            variant="outline"
            size="md"
            onClick={discard}
            disabled={!dirty || mutation.isPending}
          >
            Discard
          </Button>
          <Button
            variant="save"
            size="md"
            onClick={() => draft && mutation.mutate(draft)}
            disabled={!dirty || mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Save Changes
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default function PermissionsPage(): React.JSX.Element | null {
  return <PermissionsContent />;
}
