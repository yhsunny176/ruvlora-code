/**
 * Stand-in for optional server-only modules that browser bundles never call. Used by the
 * Turbopack alias in next.config.ts for `@aws-sdk/client-s3`, which unzipper (via exceljs)
 * requires only inside its unused S3 helper.
 */
export {};
