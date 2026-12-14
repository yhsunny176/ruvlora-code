'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  KeyRound,
  LogOut,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  UserX,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { AdminUserListItem } from '@ruvlora/shared';
import {
  AddAdminDialog,
  AdminActionDialog,
  EditAdminDialog,
} from '@/components/admin-users/admin-user-dialogs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ADMIN_ROLE_LABELS,
  adminUserKeys,
  listAdminUsers,
  type AdminUserAction,
} from '@/lib/admin-users-client';
import { formatListDate } from '@/lib/product-list-format';
import { useAdminSession } from '@/lib/use-admin-session';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const CARDS: ReadonlyArray<{
  label: string;
  icon: LucideIcon;
  tone: string;
  count: (items: readonly AdminUserListItem[]) => number;
}> = [
  { label: 'Admins', icon: Users, tone: 'text-status-info-ink', count: (a) => a.length },
  {
    label: 'Can Sign In',
    icon: UserCheck,
    tone: 'text-status-success-ink',
    count: (a) => a.filter((x) => x.isActive).length,
  },
  {
    label: 'Turned Off',
    icon: UserX,
    tone: 'text-status-danger-ink',
    count: (a) => a.filter((x) => !x.isActive).length,
  },
  {
    label: 'Two-factor Not Set Up',
    icon: ShieldOff,
    tone: 'text-status-warning-ink',
    count: (a) => a.filter((x) => x.isActive && !(x.mfaEnabled && x.mfaEnrolled)).length,
  },
];

function TwoFactor({ admin }: { admin: AdminUserListItem }): React.JSX.Element {
  if (!admin.mfaEnabled) return <span className="text-walnut">Off</span>;
  return admin.mfaEnrolled ? (
    <span className="text-status-success-ink inline-flex items-center gap-1">
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
      On
    </span>
  ) : (
    <span className="text-status-warning-ink">Set up at next sign-in</span>
  );
}

function Status({ admin }: { admin: AdminUserListItem }): React.JSX.Element {
  return admin.isActive ? (
    <Badge variant="confirmed">Active</Badge>
  ) : (
    <Badge variant="danger">Turned off</Badge>
  );
}

type Dialog =
  | { kind: 'add' }
  | { kind: 'edit'; admin: AdminUserListItem }
  | { kind: 'action'; admin: AdminUserListItem; action: AdminUserAction };

function RowActions({
  admin,
  isSelf,
  open,
}: {
  admin: AdminUserListItem;
  isSelf: boolean;
  open: (dialog: Dialog) => void;
}): React.JSX.Element {
  if (isSelf) {
    return <span className="text-walnut text-xs">Change your own account on the Account page</span>;
  }
  const action = (a: AdminUserAction) => () => open({ kind: 'action', admin, action: a });
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => open({ kind: 'edit', admin })}
        aria-label={`Edit ${admin.fullName}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        Edit
      </Button>
      {admin.mfaEnabled && admin.mfaEnrolled ? (
        <Button
          variant="outline"
          size="sm"
          onClick={action('reset-mfa')}
          aria-label={`Reset two-factor for ${admin.fullName}`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Reset 2FA
        </Button>
      ) : null}
      {admin.isActive ? (
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={action('password-link')}
            aria-label={`Send a password link to ${admin.fullName}`}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            Password link
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={action('sign-out')}
            aria-label={`Sign ${admin.fullName} out everywhere`}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </Button>
        </>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        onClick={action('delete')}
        aria-label={`Delete ${admin.fullName}`}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        Delete
      </Button>
    </div>
  );
}

function AdminUsersContent(): React.JSX.Element | null {
  const router = useRouter();
  const { admin: me, role, isLoading: sessionLoading } = useAdminSession();
  const isOwner = role === 'owner';
  const [dialog, setDialog] = React.useState<Dialog | null>(null);

  // The sidebar hides this page from managers and staff; a typed URL lands them on the dashboard.
  React.useEffect(() => {
    if (!sessionLoading && !isOwner) router.replace('/');
  }, [sessionLoading, isOwner, router]);

  const query = useQuery({
    queryKey: adminUserKeys.all,
    queryFn: listAdminUsers,
    enabled: isOwner,
  });

  if (sessionLoading || !isOwner) return null;
  const items = query.data ?? [];
  const lastSignIn = (a: AdminUserListItem) =>
    a.lastLoginAt ? formatListDate(a.lastLoginAt) : 'Never';

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Admin Users</h1>
          <p className="text-walnut mt-1 text-sm">
            Who can sign in to the admin panel, and what they can do.
          </p>
        </div>
        <Button
          variant="save"
          size="lg"
          className="h-11"
          onClick={() => setDialog({ kind: 'add' })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Admin
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {CARDS.map(({ label, icon: Icon, tone, count }) => (
          <div key={label} className="bg-paper border-strong rounded-lg border p-1.5">
            <span
              className={`flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium ${tone}`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </span>
            <span className="bg-linen flex min-h-16 items-end rounded-md px-3 pt-5 pb-2.5">
              {query.data ? (
                <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                  {count(query.data)}
                </span>
              ) : query.isError ? (
                <span className="text-muted text-sm">—</span>
              ) : (
                <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
              )}
            </span>
          </div>
        ))}
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {query.isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-busy="true" aria-label="Loading admins">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load the admins</p>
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
          <>
            <div className="relative hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-ledger text-espresso border-b text-sm font-semibold">
                    <th scope="col" className="py-3.5 pr-3 pl-4">
                      Name
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Role
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Two-factor
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Last Sign-in
                    </th>
                    <th scope="col" className="py-3.5 pr-4 pl-3 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-ledger divide-y">
                  {items.map((a) => (
                    <tr key={a.id} className="hover:bg-linen/60 transition-colors duration-150">
                      <td className="py-3 pr-3 pl-4">
                        <span className="text-espresso block font-medium">
                          {a.fullName}
                          {a.id === me?.id ? (
                            <span className="text-walnut ml-2 text-xs font-normal">(You)</span>
                          ) : null}
                        </span>
                        <span className="text-walnut block text-xs break-all">{a.email}</span>
                      </td>
                      <td className="text-espresso px-3 py-3">{ADMIN_ROLE_LABELS[a.role]}</td>
                      <td className="px-3 py-3">
                        <Status admin={a} />
                      </td>
                      <td className="px-3 py-3">
                        <TwoFactor admin={a} />
                      </td>
                      <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
                        {lastSignIn(a)}
                      </td>
                      <td className="py-3 pr-4 pl-3 text-right">
                        <RowActions admin={a} isSelf={a.id === me?.id} open={setDialog} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-ledger divide-y lg:hidden">
              {items.map((a) => (
                <li key={a.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-espresso block font-medium">
                        {a.fullName}
                        {a.id === me?.id ? (
                          <span className="text-walnut ml-2 text-xs font-normal">(You)</span>
                        ) : null}
                      </span>
                      <span className="text-walnut block text-xs break-all">{a.email}</span>
                    </div>
                    <Status admin={a} />
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <dt className="text-walnut">Role</dt>
                      <dd className="text-espresso mt-0.5">{ADMIN_ROLE_LABELS[a.role]}</dd>
                    </div>
                    <div>
                      <dt className="text-walnut">Two-factor</dt>
                      <dd className="mt-0.5">
                        <TwoFactor admin={a} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-walnut">Last sign-in</dt>
                      <dd className="text-espresso mt-0.5 tabular-nums">{lastSignIn(a)}</dd>
                    </div>
                  </dl>
                  <RowActions admin={a} isSelf={a.id === me?.id} open={setDialog} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {dialog?.kind === 'add' ? <AddAdminDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'edit' ? (
        <EditAdminDialog admin={dialog.admin} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === 'action' ? (
        <AdminActionDialog
          admin={dialog.admin}
          action={dialog.action}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}

export default function AdminUsersPage(): React.JSX.Element | null {
  return <AdminUsersContent />;
}
