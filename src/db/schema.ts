import type { ReferenceConfig, SQLiteColumn } from 'drizzle-orm/sqlite-core';

import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core';

import { users } from './auth-schema';

const id = text()
  .primaryKey()
  .$defaultFn(() => crypto.randomUUID());

const createdAt = integer('created_at', { mode: 'timestamp_ms' })
  .notNull()
  .default(sql`(unixepoch('subsec') * 1000)`);

const updatedAt = integer('updated_at', { mode: 'timestamp_ms' })
  .notNull()
  .default(sql`(unixepoch('subsec') * 1000)`)
  .$onUpdate(() => new Date());

const foreignColumn = (column: SQLiteColumn, config?: ReferenceConfig['actions']) =>
  text()
    .references(() => column, config)
    .notNull();

export const snippets = sqliteTable(
  'snippets',
  {
    id,

    title: text().notNull(),
    description: text(),

    code: text().notNull(),
    files: text({ mode: 'json' })
      .$type<Array<{ path: string; content: string | null }>>()
      .notNull()
      .default([]),
    language: text().notNull().default('plaintext'),
    secret: integer({ mode: 'boolean' }).notNull().default(false),
    favorite: integer({ mode: 'boolean' }).notNull().default(false),

    userId: foreignColumn(users.id, { onDelete: 'cascade' }),

    createdAt,
    updatedAt,
  },
  (table) => [
    unique().on(table.id, table.userId),

    check(
      'secret_metadata_only',
      sql`${table.secret} = 0 OR (${table.secret} = 1 AND ${table.title} = 'Encrypted snippet' AND ${table.code} = '' AND ${table.files} = '[]' AND ${table.description} IS NULL AND ${table.language} = 'encrypted')`,
    ),
    index('snippets_user_updated_idx').on(table.userId, table.updatedAt),
  ],
);

export const vaults = sqliteTable('user_vaults', {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  envelope: text().notNull(),
  revision: integer().notNull().default(1),
  createdAt,
  updatedAt,
});
export const secrets = sqliteTable(
  'snippet_secrets',
  {
    snippetId: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => vaults.userId, { onDelete: 'cascade' }),
    payload: text().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.snippetId, table.userId],
      foreignColumns: [snippets.id, snippets.userId],
    }).onDelete('cascade'),
    index('snippet_secrets_user_idx').on(table.userId),
  ],
);

export const collections = sqliteTable(
  'collections',
  {
    id,

    title: text().notNull(),

    userId: foreignColumn(users.id, { onDelete: 'cascade' }),

    createdAt,
    updatedAt,
  },
  (table) => [
    unique().on(table.id, table.userId),
    unique().on(table.userId, table.title),
    index('collections_user_updated_idx').on(table.userId, table.updatedAt),
  ],
);

export const snippetsToCollections = sqliteTable(
  'snippets_to_collections',
  {
    snippetId: text().notNull(),
    collectionId: text().notNull(),
    userId: text().notNull(),

    createdAt,
  },
  (table) => [
    primaryKey({
      columns: [table.snippetId, table.collectionId],
    }),

    index('memberships_collection_idx').on(table.collectionId, table.userId),

    foreignKey({
      columns: [table.snippetId, table.userId],
      foreignColumns: [snippets.id, snippets.userId],
    }).onDelete('cascade'),

    foreignKey({
      columns: [table.collectionId, table.userId],
      foreignColumns: [collections.id, collections.userId],
    }).onDelete('cascade'),
  ],
);

export const snippetViews = sqliteTable(
  'snippet_views',
  {
    snippetId: text().notNull(),
    userId: text().notNull(),
    viewedAt: integer('viewed_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch('subsec') * 1000)`),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.snippetId] }),
    index('views_user_viewed_idx').on(table.userId, table.viewedAt),
    foreignKey({
      columns: [table.snippetId, table.userId],
      foreignColumns: [snippets.id, snippets.userId],
    }).onDelete('cascade'),
  ],
);

export * from './auth-schema';

// Links carry their permissions and expiry. Only revoking a group of links creates state.
export const shareRevocations = sqliteTable('share_revocations', {
  resource: text().primaryKey(),
  userId: foreignColumn(users.id, { onDelete: 'cascade' }),
  generation: text().notNull(),
});

export const cliTokens = sqliteTable(
  'cli_tokens',
  {
    id,
    userId: foreignColumn(users.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    digest: text().notNull().unique(),
    scope: text({ enum: ['snippet', 'collection', 'library'] }).notNull(),
    target: text(),
    createdAt,
    expiresAt: integer({ mode: 'timestamp_ms' }).notNull(),
    lastUsedAt: integer({ mode: 'timestamp_ms' }),
  },
  (table) => [index('cli_tokens_owner_idx').on(table.userId)],
);

export const cliCodes = sqliteTable(
  'cli_codes',
  {
    digest: text().primaryKey(),
    userId: foreignColumn(users.id, { onDelete: 'cascade' }),
    redirectUri: text().notNull(),
    challenge: text().notNull(),
    expiresAt: integer({ mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('cli_code_expiry_idx').on(table.expiresAt)],
);

// A browser grant owns a rotating credential pair. Deleting its access row
// also removes the grant and its complete replay history.
export const cliSessions = sqliteTable('cli_sessions', {
  tokenId: text()
    .primaryKey()
    .references(() => cliTokens.id, { onDelete: 'cascade' }),
  expiresAt: integer({ mode: 'timestamp_ms' }).notNull(),
  idleUntil: integer({ mode: 'timestamp_ms' }).notNull(),
});

export const cliRefreshTokens = sqliteTable(
  'cli_refresh_tokens',
  {
    digest: text().primaryKey(),
    tokenId: foreignColumn(cliSessions.tokenId, { onDelete: 'cascade' }),
    consumedAt: integer({ mode: 'timestamp_ms' }),
  },
  (table) => [index('cli_refresh_session_idx').on(table.tokenId)],
);
