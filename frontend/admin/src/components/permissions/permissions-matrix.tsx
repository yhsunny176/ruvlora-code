import * as React from 'react';
import { Check, Lock } from 'lucide-react';
import { PERMISSIONS, type PermissionKey, type RolePermissions } from '@ruvlora/shared';
import { permissionLabel, type GrantableRoleName } from '@/lib/permissions-client';

const ROLES: ReadonlyArray<{ role: GrantableRoleName; label: string }> = [
  { role: 'manager', label: 'Manager' },
  { role: 'staff', label: 'Staff' },
];

const GROUPS = [...new Set(PERMISSIONS.map((p) => p.group))];

export function PermissionsMatrix({
  value,
  disabled,
  onToggle,
}: {
  value: RolePermissions;
  disabled?: boolean;
  onToggle: (role: GrantableRoleName, key: PermissionKey, on: boolean) => void;
}): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <caption className="sr-only">What each role can do</caption>
        <thead>
          <tr className="border-ledger text-espresso border-b text-sm font-semibold">
            <th scope="col" className="py-3.5 pr-3 pl-4">
              Permission
            </th>
            <th scope="col" className="w-24 px-3 py-3.5 text-center">
              Owner
            </th>
            {ROLES.map(({ role, label }) => (
              <th key={role} scope="col" className="w-24 px-3 py-3.5 text-center">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        {GROUPS.map((group) => (
          <tbody key={group} className="divide-ledger divide-y">
            <tr className="bg-linen">
              <th
                scope="colgroup"
                colSpan={2 + ROLES.length}
                className="text-walnut py-2 pr-3 pl-4 text-xs font-semibold tracking-wide"
              >
                {group}
              </th>
            </tr>
            {PERMISSIONS.filter((p) => p.group === group).map((p) => {
              const ownerOnly = 'ownerOnly' in p;
              const needs = p.requires.map(permissionLabel).join(', ');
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
                  </th>
                  <td className="px-3 py-3 text-center">
                    <Check
                      role="img"
                      className="text-status-success-ink mx-auto h-4 w-4"
                      aria-label={`Owner: ${p.label} (always on)`}
                    />
                  </td>
                  {ROLES.map(({ role, label }) => (
                    <td key={role} className="px-3 py-3 text-center">
                      {ownerOnly ? (
                        <Lock
                          role="img"
                          className="text-muted mx-auto h-4 w-4"
                          aria-label={`${label}: ${p.label} (owner only)`}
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
