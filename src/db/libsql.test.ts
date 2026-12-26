import { eq } from 'drizzle-orm';
import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { join as pathJoin } from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vite-plus/test';

import { copyLibrary } from '#/features/account/server/import.repository';
import {
  createCollection,
  deleteCollection,
} from '#/features/collections/server/collections.functions';
import { addSnippetToCollection } from '#/features/snippet-collections/server/snippet-collections.functions';
import { recordSnippetView } from '#/features/snippet-views/server/snippet-views.functions';
import {
  createSnippet,
  deleteSnippet,
  replaceSnippet,
} from '#/features/snippets/server/snippets.functions';
import {
  readSecret,
  readVault,
  writeSecret,
  writeVault,
} from '#/features/vault/server/vault.functions';

import { users } from './auth-schema';
import { db } from './index';
import { snippetViews, snippets, snippetsToCollections } from './schema';

vi.mock('#/env', async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'snippetbox-'));
  return {
    env: { TURSO_DATABASE_URL: 'file:' + join(dir, 'test.db'), TURSO_AUTH_TOKEN: 'test' },
    dir,
  };
});
vi.mock('#/lib/auth.middlerware', () => ({ ensureAuthenticated: {} }));
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({
    middleware() {
      return this;
    },
    validator() {
      return this;
    },
    handler:
      (fn: (args: unknown) => unknown) =>
      ({ data }: { data: unknown }) =>
        fn({ data, context: { user: { id: 'alice' } } }),
  }),
}));
const userId = 'alice';
const content = {
  title: 'Test',
  description: 'demo',
  language: 'typescript',
  code: 'export {}',
  files: [],
  favorite: false,
};
beforeAll(async () => {
  for (const folder of readdirSync('drizzle').sort()) {
    await db.$client.executeMultiple(
      readFileSync(pathJoin('drizzle', folder, 'migration.sql'), 'utf8'),
    );
  }
  await db
    .insert(users)
    .values({ id: userId, name: userId, email: 'alice@example.com', createdAt: new Date() });
});
afterAll(async () => {
  db.$client.close();
  const { dir } = await vi.importMock<{ dir: string }>('#/env');
  rmSync(dir, { recursive: true });
});
it('commits linked writes, rolls back invalid links and cascades deletions', async () => {
  const [snippet] = await createSnippet({ data: content });
  const [collection] = await createCollection({
    data: { title: 'Tools', snippetIds: [snippet!.id] },
  });
  const snippetId = snippet!.id;
  const collectionId = collection!.id;
  await addSnippetToCollection({ data: { snippetId, collectionId } });
  await recordSnippetView({ data: { snippetId } });
  await expect(
    replaceSnippet({
      data: {
        snippetId,
        values: { ...content, title: 'Changed', collectionIds: [crypto.randomUUID()] },
      },
    }),
  ).rejects.toThrow();
  expect(await db.select().from(snippetsToCollections)).toHaveLength(1);
  expect((await db.select().from(snippets).where(eq(snippets.id, snippetId)).get())?.title).toBe(
    'Test',
  );
  await replaceSnippet({
    data: { snippetId, values: { ...content, collectionIds: [collectionId] } },
  });
  await deleteCollection({ data: { id: collectionId } });
  expect(await db.select().from(snippetsToCollections)).toHaveLength(0);
  await deleteSnippet({ data: { id: snippetId } });
  expect(await db.select().from(snippetViews)).toHaveLength(0);
});
it('deduplicates browser imports', async () => {
  const data = {
    snippets: [{ ...content, id: 'a' }],
    collections: [{ id: 'b', title: 'Folder' }],
    memberships: [{ snippetId: 'a', collectionId: 'b' }],
  };
  expect(await copyLibrary(userId, data)).toEqual({ added: 1 });
  expect(await copyLibrary(userId, data)).toEqual({ added: 0 });
});
it('checks vault revisions and prevents reclassification', async () => {
  const id = crypto.randomUUID();
  const key = { iv: 'A'.repeat(16), data: 'A'.repeat(64) };
  const envelope = {
    version: 1 as const,
    password: key,
    salt: 'A'.repeat(22) + '==',
    recovery: null,
  };
  const payload = { version: 1 as const, key, body: key };
  expect(await readVault({ data: { userId } })).toBeNull();
  await writeVault({ data: { userId, envelope, previous: null } });
  await writeVault({ data: { userId, envelope, previous: 1 } });
  expect(await readVault({ data: { userId } })).toEqual({ revision: 2, envelope });
  const data = { userId, id, revision: 2, collectionIds: [], editing: false, payload };
  await writeSecret({ data });
  await expect(writeSecret({ data: { ...data, editing: true, revision: 1 } })).rejects.toThrow(
    'Vault changed',
  );
  await writeSecret({ data: { ...data, editing: true } });
  expect(await readSecret({ data: { userId, id } })).toEqual(payload);
  await expect(
    db.update(snippets).set({ secret: false }).where(eq(snippets.id, id)).run(),
  ).rejects.toThrow();
});

it('rejects history and membership writes for unknown snippets', async () => {
  const snippetId = crypto.randomUUID();
  await expect(recordSnippetView({ data: { snippetId } })).rejects.toBeDefined();
  await expect(
    addSnippetToCollection({ data: { snippetId, collectionId: crypto.randomUUID() } }),
  ).rejects.toBeDefined();
});
