'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminRoleEnum,
  AdminUserCreateSchema,
  type AdminRoleValue,
  type AdminUserListItem,
} from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  ADMIN_ROLE_HELP,
  ADMIN_ROLE_LABELS,
  adminUserKeys,
  createAdminUser,
  runAdminUserAction,
  updateAdminUser,
  type AdminUserAction,
} from '@/lib/admin-users-client';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function useRefresh(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: adminUserKeys.all });
}

function Pending({ on }: { on: boolean }): React.JSX.Element | null {
  return on ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null;
}

function RolePicker({
  id,
  value,
  onChange,
}: {
  id: string;
  value: AdminRoleValue;
  onChange: (role: AdminRoleValue) => void;
}): React.JSX.Element {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Role</Label>
      <Select
        id={id}
        value={value}
        aria-describedby={`${id}-help`}
        onChange={(e) => onChange(e.target.value as AdminRoleValue)}
      >
        {AdminRoleEnum.options.map((role) => (
          <option key={role} value={role}>
            {ADMIN_ROLE_LABELS[role]}
          </option>
        ))}
      </Select>
      <p id={`${id}-help`} className="text-walnut text-xs">
        {ADMIN_ROLE_HELP[value]}
      </p>
    </div>
  );
}

export function AddAdminDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const refresh = useRefresh();
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<AdminRoleValue>('staff');
  const [errors, setErrors] = React.useState<{ fullName?: string; email?: string }>({});

  const mutation = useMutation({
    mutationFn: createAdminUser,
    onSuccess: async (result, input) => {
      if (result.emailSent) {
        toast.success(`Invitation sent to ${input.email}.`);
      } else {
        toast.warning(
          `Account created, but the email to ${input.email} was not sent. Use “Send password link” to try again.`,
        );
      }
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, 'Couldn’t add this admin.')),
  });

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const parsed = AdminUserCreateSchema.safeParse({ fullName, email, role });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof typeof errors;
        if (!next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate(parsed.data);
  };

  return (
    <Modal
      title="Add admin"
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="save" type="submit" form="admin-add-form" disabled={mutation.isPending}>
            <Pending on={mutation.isPending} />
            Send invitation
          </Button>
        </>
      }
    >
      <form id="admin-add-form" className="space-y-4" onSubmit={submit} noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="admin-name">Full name</Label>
          <Input
            id="admin-name"
            value={fullName}
            maxLength={150}
            autoComplete="off"
            aria-invalid={errors.fullName ? true : undefined}
            aria-describedby={errors.fullName ? 'admin-name-error' : undefined}
            onChange={(e) => setFullName(e.target.value)}
          />
          {errors.fullName ? (
            <p id="admin-name-error" className="text-status-danger-ink text-xs">
              {errors.fullName}
            </p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-email">Email</Label>
          <Input
            id="admin-email"
            type="email"
            value={email}
            maxLength={255}
            autoComplete="off"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? 'admin-email-error' : 'admin-email-help'}
            onChange={(e) => setEmail(e.target.value)}
          />
          {errors.email ? (
            <p id="admin-email-error" className="text-status-danger-ink text-xs">
              {errors.email}
            </p>
          ) : (
            <p id="admin-email-help" className="text-walnut text-xs">
              They get a link (valid 24 hours) to set their password, then set up two-factor
              sign-in.
            </p>
          )}
        </div>
        <RolePicker id="admin-role" value={role} onChange={setRole} />
      </form>
    </Modal>
  );
}

export function EditAdminDialog({
  admin,
  onClose,
}: {
  admin: AdminUserListItem;
  onClose: () => void;
}): React.JSX.Element {
  const refresh = useRefresh();
  const [role, setRole] = React.useState<AdminRoleValue>(admin.role);
  const [isActive, setIsActive] = React.useState(admin.isActive);
  const changed = role !== admin.role || isActive !== admin.isActive;

  const mutation = useMutation({
    mutationFn: () =>
      updateAdminUser(admin.id, {
        ...(role !== admin.role ? { role } : {}),
        ...(isActive !== admin.isActive ? { isActive } : {}),
      }),
    onSuccess: async () => {
      toast.success(`${admin.fullName} was updated and signed out of every device.`);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, 'Couldn’t update this admin.')),
  });

  return (
    <Modal
      title={`Edit ${admin.fullName}`}
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="save"
            disabled={!changed || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            <Pending on={mutation.isPending} />
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <RolePicker id="admin-edit-role" value={role} onChange={setRole} />
        <Switch
          id="admin-edit-active"
          checked={isActive}
          onCheckedChange={setIsActive}
          label="Can sign in"
          description="Turn off to block access without deleting the account."
        />
        {changed ? (
          <p className="text-walnut text-xs">
            Saving signs {admin.fullName} out of every device. Their current page keeps working for
            up to 15 minutes.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

const ACTIONS: Record<
  AdminUserAction,
  { title: string; body: (name: string) => string; confirm: string; done: string }
> = {
  'reset-mfa': {
    title: 'Reset two-factor?',
    body: (name) =>
      `${name}’s authenticator app is removed and they are signed out everywhere. At their next sign-in they scan a new QR code. Use this when they lost their phone.`,
    confirm: 'Reset two-factor',
    done: 'Two-factor reset. They will set it up again at their next sign-in.',
  },
  'sign-out': {
    title: 'Sign out everywhere?',
    body: (name) =>
      `${name} is signed out of every device and must sign in again. Remembered devices are forgotten.`,
    confirm: 'Sign out everywhere',
    done: 'Signed out of every device.',
  },
  'password-link': {
    title: 'Send password link?',
    body: (name) =>
      `${name} gets an email with a link (valid 24 hours) to set a new password. Their current password keeps working until they use it.`,
    confirm: 'Send link',
    done: 'Password link sent.',
  },
  delete: {
    title: 'Delete admin?',
    body: (name) =>
      `${name}’s account is permanently deleted and they are signed out everywhere. Orders and history they touched are kept. This can’t be undone; to pause access instead, turn the account off with Edit.`,
    confirm: 'Delete admin',
    done: 'Admin deleted.',
  },
};

export function AdminActionDialog({
  admin,
  action,
  onClose,
}: {
  admin: AdminUserListItem;
  action: AdminUserAction;
  onClose: () => void;
}): React.JSX.Element {
  const refresh = useRefresh();
  const copy = ACTIONS[action];
  // Delete needs the admin's email typed, so a wrong row or a stray click can't remove anyone.
  const [typed, setTyped] = React.useState('');
  const blocked = action === 'delete' && typed.trim().toLowerCase() !== admin.email.toLowerCase();
  const mutation = useMutation({
    mutationFn: () => runAdminUserAction(admin.id, action),
    onSuccess: async (result) => {
      if (result.emailSent === false) {
        toast.warning('The email could not be sent. Check the email settings and try again.');
      } else {
        toast.success(copy.done);
      }
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, 'Couldn’t complete this action.')),
  });

  return (
    <Modal
      title={copy.title}
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant={action === 'password-link' ? 'save' : 'danger'}
            disabled={mutation.isPending || blocked}
            onClick={() => mutation.mutate()}
          >
            <Pending on={mutation.isPending} />
            {copy.confirm}
          </Button>
        </>
      }
    >
      <p className="text-walnut text-sm">{copy.body(admin.fullName)}</p>
      {action === 'delete' ? (
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="admin-delete-confirm">
            Type <span className="font-mono font-semibold">{admin.email}</span> to confirm
          </Label>
          <Input
            id="admin-delete-confirm"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="font-mono"
          />
        </div>
      ) : null}
    </Modal>
  );
}
