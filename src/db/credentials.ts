export function databaseCredentials(url: string, token?: string) {
  if (url.startsWith('file:')) return { url };
  if (!url.startsWith('libsql://'))
    throw new Error('Expected file: or libsql:// in TURSO_DATABASE_URL');
  const authToken = token?.trim();
  if (!authToken) throw new Error('TURSO_AUTH_TOKEN is required for Turso Cloud');
  return { url, authToken };
}
