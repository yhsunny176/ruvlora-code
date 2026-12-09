import { z } from 'zod';

export const AdminRoleEnum = z.enum(['owner', 'manager', 'staff']);

/** One admin account as the owner sees it on the Admin Users page. */
export const AdminUserListItemSchema = z.object({
  id: z.string().uuid(),
  email: z.string(),
  fullName: z.string(),
  role: AdminRoleEnum,
  isActive: z.boolean(),
  /** Two-factor required at sign-in. */
  mfaEnabled: z.boolean(),
  /** An authenticator app is set up (false = will be asked to set one up at next sign-in). */
  mfaEnrolled: z.boolean(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
});

export const AdminUserCreateSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter the full name').max(150),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
    role: AdminRoleEnum,
  })
  .strict();

/** Change role and/or turn the account on or off. At least one field. */
export const AdminUserUpdateSchema = z
  .object({
    role: AdminRoleEnum.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.role !== undefined || v.isActive !== undefined, {
    message: 'Nothing to change',
  });

export type AdminRoleValue = z.infer<typeof AdminRoleEnum>;
export type AdminUserListItem = z.infer<typeof AdminUserListItemSchema>;
export type AdminUserCreate = z.infer<typeof AdminUserCreateSchema>;
export type AdminUserUpdate = z.infer<typeof AdminUserUpdateSchema>;
