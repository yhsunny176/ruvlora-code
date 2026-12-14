import { SetMetadata } from '@nestjs/common';
import type { PermissionKey } from '@ruvlora/shared';

export const CAN_KEY = 'can';
/** Route needs this permission (checked by `PermissionsGuard`, after `AuthGuard`). */
export const Can = (key: PermissionKey) => SetMetadata(CAN_KEY, key);
