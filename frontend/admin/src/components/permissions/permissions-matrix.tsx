import * as React from 'react';
import { Check, Lock, Minus } from 'lucide-react';
import {
  effectivePermissions,
  PERMISSIONS,
  type PermissionKey,
  type RolePermissions,
} from '@ruvlora/shared';
import {
  permissionLabel,
  roleKeys,
  type GrantableRoleName,
  type PermissionsAdmin,
} from '@/lib/permissions-client';

const ROLES: ReadonlyArray<{ role: GrantableRoleName; label: string }> = [
  { role: 'manager', label: 'Manager' },
  { role: 'staff', label: 'Staff' },
];

const GROUPS = [...new Set(PERMISSIONS.map((p) => p.group))];

const ROLE_LABEL: Record<GrantableRoleName, string> = { manager: 'Manager', staff: 'Staff' };

/** Role view: one checkbox column per role. Person view (`person` set): their role, read-only, then their own ticks. */
export function PermissionsMatrix({
  value,
  person,
  disabled,
  onToggle,
}: {
  value: RolePermissions;
  person?: PermissionsAdmin | undefined;
  disabled?: boolean;
  onToggle: (role: GrantableRoleName, key: PermissionKey, on: boolean) => void;
}): React.JSX.Element {
  const fromRole = person ? roleKeys(value, person.role) : [];
  const personKeys = person ? effectivePermissions(person.role, value, person.id) : [];
  const roleName = person ? `${ROLE_LABEL[person.role]} role` : '';
  const columns = person ? 2 : ROLES.length;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <caption className="sr-only">
          {person ? `What ${person.fullName} can do` : 'What each role can do'}
        </caption>
        <thead>
          <tr className="border-ledger text-espresso border-b text-sm font-semibold">
            <th scope="col" className="py-3.5 pr-3 pl-4">
              Permission
            </th>
            <th scope="col" className="w-24 px-3 py-3.5 text-center">
              Owner
            </th>
            {person ? (
              <>
                <th scope="col" className="w-28 px-3 py-3.5 text-center">
                  {roleName}
                </th>
                <th scope="col" className="w-28 px-3 py-3.5 text-center">
                  {person.fullName}
                </th>
              </>
            ) : (
              ROLES.map(({ role, label }) => (
                <th key={role} scope="col" className="w-24 px-3 py-3.5 text-center">
                  {label}
                </th>
              ))
            )}
          </tr>
        </thead>
        {GROUPS.map((group) => (
          <tbody key={group} className="divide-ledger divide-y">
            <tr className="bg-linen">
              <th
                scope="colgroup"
                colSpan={2 + columns}
                className="text-walnut py-2 pr-3 pl-4 text-xs font-semibold tracking-wide"
              >
                {group}
              </th>
            </tr>
            {PERMISSIONS.filter((p) => p.group === group).map((p) => {
              const ownerOnly = 'ownerOnly' in p;
              const staffNever = 'staffNever' in p;
              const needs = p.requires.map(permissionLabel).join(', ');
              const roleHas = fromRole.includes(p.key);
              const personHas = personKeys.includes(p.key);
              return (
                <tr key={p.key} className="hover:bg-linen/60 transition-colors duration-150">
                  <th scope="row" className="py-3 pr-3 pl-4 font-normal">
                    <span className="text-espresso block font-medium">{p.label}</span>
                    {p.help ? <span className="text-walnut block text-xs">{p.help}</span> : null}
                    {needs ? (
                      <span className="text-walnut block text-xs">Needs: {needs}</span>
                    ) : null}
                    {ownerOnly ? (
                      <span className="text-walnut block text-xs">
                        Owner only: this can’t be given to anyone else.
                      </span>
                    ) : null}
                    {staffNever ? (
                      <span className="text-walnut block text-xs">
                        Owners and managers only: staff can never publish.
                      </span>
                    ) : null}
                    {person && roleHas !== personHas ? (
                      <span className="text-status-warning-ink block text-xs font-medium">
                        Differs from {roleName}
                      </span>
                    ) : null}
                  </th>
                  <td className="px-3 py-3 text-center">
                    <Check
                      role="img"
                      className="text-status-success-ink mx-auto h-4 w-4"
                      aria-label={`Owner: ${p.label} (always on)`}
                    />
                  </td>
                  {person ? (
                    <>
                      <td className="px-3 py-3 text-center">
                        {roleHas ? (
                          <Check
                            role="img"
                            className="text-status-success-ink mx-auto h-4 w-4"
                            aria-label={`${roleName}: ${p.label} (on)`}
                          />
                        ) : (
                          <Minus
                            role="img"
                            className="text-muted mx-auto h-4 w-4"
                            aria-label={`${roleName}: ${p.label} (off)`}
                          />
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {ownerOnly || (staffNever && person.role === 'staff') ? (
                          <Lock
                            role="img"
                            className="text-muted mx-auto h-4 w-4"
                            aria-label={`${person.fullName}: ${p.label} (${ownerOnly ? 'owner only' : 'not for staff'})`}
                          />
                        ) : (
                          <input
                            type="checkbox"
                            className="accent-btn-purple h-4 w-4 cursor-pointer disabled:cursor-not-allowed"
                            aria-label={`${person.fullName}: ${p.label}`}
                            checked={personHas}
                            disabled={disabled}
                            onChange={(e) => onToggle(person.role, p.key, e.target.checked)}
                          />
                        )}
                      </td>
                    </>
                  ) : null}
                  {person
                    ? null
                    : ROLES.map(({ role, label }) => (
                        <td key={role} className="px-3 py-3 text-center">
                          {ownerOnly || (staffNever && role === 'staff') ? (
                            <Lock
                              role="img"
                              className="text-muted mx-auto h-4 w-4"
                              aria-label={`${label}: ${p.label} (${ownerOnly ? 'owner only' : 'not for staff'})`}
                            />
                          ) : (
                            <input
                              type="checkbox"
                              className="accent-btn-purple h-4 w-4 cursor-pointer disabled:cursor-not-allowed"
                              aria-label={`${label}: ${p.label}`}
                              checked={(value[role] as readonly string[]).includes(p.key)}
                              disabled={disabled}
                              onChange={(e) => onToggle(role, p.key, e.target.checked)}
                            />
                          )}
                        </td>
                      ))}
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}
