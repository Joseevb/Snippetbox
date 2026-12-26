import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { db } from './index';

const dir = mkdtempSync(join(tmpdir(), 'snippetbox-'));
export function createTestEnv() {
  return {
    env: {
      TURSO_DATABASE_URL: 'file:' + join(dir, 'test.db'),
      TURSO_AUTH_TOKEN: 'test',
      BETTER_AUTH_SECRET: 'local-only-share-test-key-123456789',
    },
  };
}
export async function migrateTestDatabase(database: typeof db) {
  for (const folder of readdirSync('drizzle').sort()) {
    await database.$client.executeMultiple(
      readFileSync(join('drizzle', folder, 'migration.sql'), 'utf8'),
    );
  }
}
export function closeTestDatabase(database: typeof db) {
  database.$client.close();
  rmSync(dir, { recursive: true });
}
