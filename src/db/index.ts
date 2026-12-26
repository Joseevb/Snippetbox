import { drizzle } from 'drizzle-orm/bun-sqlite';

import { env } from '#/env.ts';

export const db = drizzle(env.DATABASE_URL);

// SQLite enforces ownership constraints and cascades per connection.
db.$client.run('PRAGMA foreign_keys = ON');
