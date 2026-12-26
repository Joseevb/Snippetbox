import { eq } from 'drizzle-orm';
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';

import { users } from '#/db/auth-schema';
import { db } from '#/db/index';
import {
  collections,
  snippetsToCollections as members,
  shareRevocations,
  snippets,
} from '#/db/schema';

import { editSchema } from '../schema';
import { editShared, issueLink, readLink, revokeLinks } from './repository';

vi.mock('#/env', () => ({ env: { BETTER_AUTH_SECRET: 'local-only-share-test-key-123456789' } }));
vi.mock('#/db/index', async () => {
  const { drizzle } = await import('drizzle-orm/node-sqlite');
  return { db: drizzle(':memory:') };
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

for (const name of readdirSync('drizzle').sort()) {
  db.$client.exec(readFileSync('drizzle/' + name + '/migration.sql', 'utf8'));
}
beforeEach(() => {
  db.insert(users)
    .values({ id: owner, email: 'a@example.org', name: 'A', createdAt: new Date() })
    .run();
  db.insert(collections).values({ id: folder, userId: owner, title: 'Examples' }).run();
  const base = {
    userId: owner,
    title: 'Example',
    code: 'original',
    language: 'typescript',
    updatedAt: new Date(revision),
  };
  db.insert(snippets)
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
  db.insert(members)
    .values([id, hidden].map((snippetId) => ({ snippetId, collectionId: folder, userId: owner })))
    .run();
});
afterEach(() => {
  vi.useRealTimers();
  db.delete(users).where(eq(users.id, owner)).run();
});

it('only issues and revokes ordinary resources for the owner', () => {
  expect(() => issueLink(invite, 'other')).toThrow();
  expect(() => issueLink(collection, 'other')).toThrow();
  expect(() => issueLink({ ...invite, id: hidden }, owner)).toThrow();
  expect(() => revokeLinks(invite, 'other')).toThrow();
  const token = issueLink(invite, owner);
  expect(db.select().from(shareRevocations).all()).toEqual([]);
  expect(readLink(token)?.items).toEqual([
    { ...content, id, revision, title: 'Example', language: 'typescript', code: 'original' },
  ]);
  expect(editShared({ token, id, revision, content })).toBe(false);
  for (const invalid of ['x', token + '.more', token.slice(0, -2) + '!!', 'A' + token.slice(1)])
    expect(readLink(invalid)).toBeNull();
  db.delete(snippets).where(eq(snippets.id, id)).run();
  expect(readLink(token)).toBeNull();
});
it('enforces expiry for reads and writes and supports permanent links until revoked', () => {
  vi.useFakeTimers();
  const temporary = issueLink({ ...invite, lifetime: 'hour', access: 'write' }, owner);
  const permanent = issueLink({ ...invite, lifetime: 'permanent' }, owner);
  vi.advanceTimersByTime(3600000);
  expect(readLink(temporary)).toBeNull();
  expect(editShared({ token: temporary, id, revision, content })).toBe(false);
  expect(readLink(permanent)?.expires).toBeNull();
  revokeLinks(invite, owner);
  expect(readLink(permanent)).toBeNull();
  const renewed = issueLink(invite, owner);
  expect(readLink(renewed)).toBeTruthy();
  revokeLinks(invite, owner);
  expect(readLink(renewed)).toBeNull();
});
it('checks current membership on every edit and excludes vault metadata', () => {
  const token = issueLink(collection, owner);
  expect(readLink(token)?.items.map((i) => i.id)).toEqual([id]);
  for (const target of [hidden, unrelated])
    expect(editShared({ token, id: target, revision, content })).toBe(false);
  db.delete(members).where(eq(members.snippetId, id)).run();
  expect(editShared({ token, id, revision, content })).toBe(false);
  expect(readLink(token)?.items).toEqual([]);
  db.insert(members).values({ snippetId: unrelated, userId: owner, collectionId: folder }).run();
  expect(editShared({ token, id: unrelated, revision, content })).toBe(true);
  expect(readLink(token)?.items[0]?.title).toBe('Updated');
  expect(editShared({ token, id: unrelated, revision, content })).toBe(false);
});
it('edits a tree without granting owner permissions or replacing membership', () => {
  const token = issueLink({ ...invite, access: 'write' }, owner);
  const change = {
    id,
    token,
    revision,
    content: { ...content, code: '', files: [{ path: 'app.ts', content: 'export {}' }] },
  };
  expect(
    editSchema.safeParse({ ...change, content: { ...content, userId: 'other' } }).success,
  ).toBe(false);
  expect(editShared({ ...change, id: unrelated })).toBe(false);
  expect(editShared(editSchema.parse(change))).toBe(true);
  expect(readLink(token)?.items[0]?.files).toEqual(change.content.files);
  expect(db.select().from(members).all()).toHaveLength(2);
});
