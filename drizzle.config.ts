import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

import { databaseCredentials } from './src/db/credentials';

config({ path: ['.env.local', '.env'] });
const databaseUrl = process.env['TURSO_DATABASE_URL'];
const authToken = process.env['TURSO_AUTH_TOKEN'];

export default defineConfig({
  out: './drizzle',
  schema: './src/db/schema.ts',
  dialect: 'turso',
  ...(databaseUrl ? { dbCredentials: databaseCredentials(databaseUrl, authToken) } : {}),
});
