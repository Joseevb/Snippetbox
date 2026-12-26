import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vite-plus/test';

import { users } from '#/db/auth-schema';
import { db } from '#/db/index';
import {
  collections,
  snippetsToCollections as members,
  shareRevocations,
  snippets,
} from '#/db/schema';
import { closeTestDatabase, migrateTestDatabase } from '#/db/testing';

import { editSchema } from '../schema';
import { editShared, issueLink, readLink, revokeLinks } from './repository';

vi.mock('#/env', async () => {
  const { createTestEnv } = await import('#/db/testing');
  return createTestEnv();
});
const owner = 'alice';
const id = crypto.randomUUID();
const hidden = crypto.randomUUID();
const unrelated = crypto.randomUUID();
const folder = crypto.randomUUID();
const invite = { id, kind: 'snippet', lifetime: 'day', access: 'read' } as const;
const collection = { ...invite, id: folder, kind: 'collection', access: 'write' } as const;
const content = {
  title: 'Updated',
  code: 'print(1)',
  language: 'python',
  files: [],
  description: null,
};
const revision = Date.now() - 5000;

beforeAll(() => migrateTestDatabase(db));
afterAll(() => closeTestDatabase(db));
beforeEach(async () => {
  await db
    .insert(users)
    .values({ id: owner, email: 'a@example.org', name: 'A', createdAt: new Date() })
    .run();
  await db.insert(collections).values({ id: folder, userId: owner, title: 'Examples' }).run();
  const base = {
    userId: owner,
    title: 'Example',
    code: 'original',
    language: 'typescript',
    updatedAt: new Date(revision),
  };
  await db
    .insert(snippets)
    .values([
      { ...base, id },
      { ...base, id: unrelated },
      {
        ...base,
        id: hidden,
        title: 'Encrypted snippet',
        code: '',
        language: 'encrypted',
        secret: true,
      },
    ])
    .run();
  await db
    .insert(members)
    .values([id, hidden].map((snippetId) => ({ snippetId, collectionId: folder, userId: owner })))
    .run();
});
afterEach(async () => {
  vi.useRealTimers();
  await db.delete(users).where(eq(users.id, owner)).run();
});

it('only issues and revokes ordinary resources for the owner', async () => {
  await expect(issueLink(invite, 'other')).rejects.toThrow();
  await expect(issueLink(collection, 'other')).rejects.toThrow();
  await expect(issueLink({ ...invite, id: hidden }, owner)).rejects.toThrow();
  await expect(revokeLinks(invite, 'other')).rejects.toThrow();
  const token = await issueLink(invite, owner);
  expect(await db.select().from(shareRevocations).all()).toEqual([]);
  expect((await readLink(token))?.items).toEqual([
    { ...content, id, revision, title: 'Example', language: 'typescript', code: 'original' },
  ]);
  expect(await editShared({ token, id, revision, content })).toBe(false);
  for (const invalid of ['x', token + '.more', token.slice(0, -2) + '!!', 'A' + token.slice(1)])
    expect(await readLink(invalid)).toBeNull();
  await db.delete(snippets).where(eq(snippets.id, id)).run();
  expect(await readLink(token)).toBeNull();
});
it('enforces expiry for reads and writes and supports permanent links until revoked', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const temporary = await issueLink({ ...invite, lifetime: 'hour', access: 'write' }, owner);
  const permanent = await issueLink({ ...invite, lifetime: 'permanent' }, owner);
  vi.setSystemTime(Date.now() + 3600000);
  expect(await readLink(temporary)).toBeNull();
  expect(await editShared({ token: temporary, id, revision, content })).toBe(false);
  expect((await readLink(permanent))?.expires).toBeNull();
  await revokeLinks(invite, owner);
  expect(await readLink(permanent)).toBeNull();
  const renewed = await issueLink(invite, owner);
  expect(await readLink(renewed)).toBeTruthy();
  await revokeLinks(invite, owner);
  expect(await readLink(renewed)).toBeNull();
});
it('checks current membership on every edit and excludes vault metadata', async () => {
  const token = await issueLink(collection, owner);
  expect((await readLink(token))?.items.map((i) => i.id)).toEqual([id]);
  for (const target of [hidden, unrelated])
    expect(await editShared({ token, id: target, revision, content })).toBe(false);
  await db.delete(members).where(eq(members.snippetId, id)).run();
  expect(await editShared({ token, id, revision, content })).toBe(false);
  expect((await readLink(token))?.items).toEqual([]);
  await db
    .insert(members)
    .values({ snippetId: unrelated, userId: owner, collectionId: folder })
    .run();
  expect(await editShared({ token, id: unrelated, revision, content })).toBe(true);
  expect((await readLink(token))?.items[0]?.title).toBe('Updated');
  expect(await editShared({ token, id: unrelated, revision, content })).toBe(false);
});
it('edits a tree without granting owner permissions or replacing membership', async () => {
  const token = await issueLink({ ...invite, access: 'write' }, owner);
  const change = {
    id,
    token,
    revision,
    content: { ...content, code: '', files: [{ path: 'app.ts', content: 'export {}' }] },
  };
  expect(
    editSchema.safeParse({ ...change, content: { ...content, userId: 'other' } }).success,
  ).toBe(false);
  expect(await editShared({ ...change, id: unrelated })).toBe(false);
  expect(await editShared(editSchema.parse(change))).toBe(true);
  expect((await readLink(token))?.items[0]?.files).toEqual(change.content.files);
  expect(await db.select().from(members).all()).toHaveLength(2);
});

it('rejects a revoked collection edit even when the snippet revision is current', async () => {
  const token = await issueLink(collection, owner);
  await revokeLinks(collection, owner);
  expect(await editShared({ token, id, revision, content })).toBe(false);
  const renewed = await issueLink(collection, owner);
  expect((await readLink(renewed))?.items[0]?.code).toBe('original');
});
