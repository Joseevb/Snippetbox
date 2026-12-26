import { drizzle } from 'drizzle-orm/bun-sqlite';

import { env } from '#/env.ts';

export const db = drizzle(env.DATABASE_URL);

// SQLite enforces ownership constraints and cascades per connection.
db.$client.run('PRAGMA foreign_keys = ON');

// Drizzle's SQLite schema does not manage triggers. Reinstall after db:push on startup.
if (db.$client.query("SELECT 1 FROM pragma_table_info('snippets') WHERE name='secret'").get()) {
  db.$client.exec(`
 CREATE TRIGGER IF NOT EXISTS immutable_snippet_security BEFORE UPDATE OF secret,userId,id ON snippets
 WHEN NEW.secret <> OLD.secret OR NEW.userId <> OLD.userId OR NEW.id <> OLD.id
 BEGIN SELECT RAISE(ABORT,'Immutable snippet identity'); END;
 CREATE TRIGGER IF NOT EXISTS secret_target BEFORE INSERT ON snippet_secrets
 WHEN NOT EXISTS (SELECT 1 FROM snippets WHERE id=NEW.snippetId AND userId=NEW.userId AND secret=1)
 BEGIN SELECT RAISE(ABORT,'Invalid secret target'); END;
 CREATE TRIGGER IF NOT EXISTS immutable_secret_target BEFORE UPDATE OF snippetId,userId ON snippet_secrets
 BEGIN SELECT RAISE(ABORT,'Immutable secret target'); END;
 `);
}
