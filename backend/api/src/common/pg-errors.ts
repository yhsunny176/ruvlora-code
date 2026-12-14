/** Postgres unique-key clash (23505), directly or wrapped by Drizzle in `cause`. */
export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const direct = (error as { code?: unknown }).code;
  const cause = (error as { cause?: { code?: unknown } }).cause?.code;
  return direct === '23505' || cause === '23505';
}
