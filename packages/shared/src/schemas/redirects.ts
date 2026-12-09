import { z } from 'zod';

/** Trims and drops trailing slashes (root `/` stays), so `/a/` and `/a` are one source. */
export const normalizeRedirectPath = (path: string): string => {
  const trimmed = path.trim();
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, '') || '/' : trimmed;
};

const sourcePath = z
  .string()
  .trim()
  .min(1, 'Source path is required')
  .max(500)
  .regex(/^\/\S*$/, 'Source must start with / and have no spaces');

const targetPath = z
  .string()
  .trim()
  .min(1, 'Target is required')
  .max(500)
  .regex(/^(\/|https?:\/\/)\S*$/i, 'Target must start with / or http(s):// and have no spaces');

const statusCode = z.union([z.literal(301), z.literal(302)]);

/** PATCH body: no defaults, so a partial update never resets status or active. */
export const RedirectPatchSchema = z
  .object({ sourcePath, targetPath, statusCode, isActive: z.boolean() })
  .partial();
export type RedirectPatch = z.infer<typeof RedirectPatchSchema>;

export const REDIRECT_SELF_LOOP_MESSAGE = 'Source and target can’t be the same path';

export const RedirectInputSchema = z
  .object({
    sourcePath,
    targetPath,
    statusCode: statusCode.default(301),
    isActive: z.boolean().default(true),
  })
  .refine((r) => normalizeRedirectPath(r.sourcePath) !== normalizeRedirectPath(r.targetPath), {
    message: REDIRECT_SELF_LOOP_MESSAGE,
    path: ['targetPath'],
  });
export type RedirectInput = z.infer<typeof RedirectInputSchema>;

export interface AdminRedirect {
  id: string;
  sourcePath: string;
  targetPath: string;
  statusCode: number;
  isActive: boolean;
  hitCount: number;
  createdAt: string;
}
