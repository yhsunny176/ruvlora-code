/** Drizzle errors end with the bound params (phones, emails): keep the SQL, drop the values. */
export const redactSqlParams = (text: string) =>
  text.replace(/params:[\s\S]*$/, 'params: [redacted]');
