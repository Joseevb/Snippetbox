import { drizzle } from 'drizzle-orm/libsql';

import { env } from '#/env.ts';

import { databaseCredentials } from './credentials';

export const db = drizzle({
  connection: databaseCredentials(env.TURSO_DATABASE_URL, env.TURSO_AUTH_TOKEN),
});
