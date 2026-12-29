import { eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vite-plus/test';

import { db } from '#/db/index';
import {
  cliTokens,
  collections,
  snippetsToCollections as links,
  snippets,
  users,
} from '#/db/schema';
import { closeTestDatabase, migrateTestDatabase } from '#/db/testing';

import { consent, tokenForm } from '../schema';
import { cliRequest } from './api';
import { perMinute } from './limit';
import { exchange } from './oauth';
import { issue, revoke, settings } from './tokens';
import {
  approveCli,
  cliSettings,
  createToken,
  revokeCliSessions,
  revokeToken,
} from './tokens.functions';

vi.mock('#/env', async () => (await import('#/db/testing')).createTestEnv());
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
      (fn: (ctx: unknown) => unknown) =>
      ({ data }: { data?: unknown } = {}) =>
        fn({ data, context: { user: { id: 'a' }, session: { createdAt: new Date() } } }),
  }),
}));
const fixture = JSON.parse(readFileSync('contracts/cli/v1/tree.json', 'utf8'));
const id: string = fixture.id;
const single = crypto.randomUUID();
const other = crypto.randomUUID();
const secret = crypto.randomUUID();
const folder = crypto.randomUUID();
const library = { name: 'CI', days: '1', grant: 'library' } as const;
const request = (path: string, token = '') =>
  cliRequest(
    new Request('https://example.test/api/v1/' + path, {
      headers: { Authorization: 'Bearer ' + token },
    }),
  );
beforeAll(async () => {
  await migrateTestDatabase(db);
  await db.insert(users).values(
    ['a', 'b'].map((key) => ({
      id: key,
      name: key,
      email: key + '@example.com',
      createdAt: new Date(),
    })),
  );
  const base = { userId: 'a', title: 'Form', code: '', language: 'typescript' };
  await db.insert(snippets).values([
    { ...base, id, files: fixture.entries },
    { ...base, id: single, code: 'private source' },
    { ...base, id: other, userId: 'b' },
    { ...base, id: secret, title: 'Encrypted snippet', secret: true, language: 'encrypted' },
  ]);
  await db.insert(collections).values({ id: folder, userId: 'a', title: 'Example' });
  await db
    .insert(links)
    .values([id, secret].map((snippetId) => ({ snippetId, userId: 'a', collectionId: folder })));
});
afterAll(() => closeTestDatabase(db));

it('isolates grant issuance, verification, expiry and revocation', async () => {
  expect((await request('me')).status).toBe(401);
  const token = await createToken({ data: library });
  if (!token) throw new Error('No token');
  const me = await request('me', token);
  expect(me.headers.get('cache-control')).toContain('no-store');
  expect(await me.json()).toMatchObject({ userId: 'a', scope: 'library' });
  const info = await cliSettings();
  expect(info.items).toHaveLength(2);
  expect(JSON.stringify(info)).not.toContain(token);
  const key = info.tokens[0]!.id;
  await revoke('b', key);
  expect((await request('me', token)).status).toBe(200);
  await revokeToken({ data: key });
  expect((await request('me', token)).status).toBe(401);
  const expired = await issue('b', library);
  await db
    .update(cliTokens)
    .set({ expiresAt: new Date(0) })
    .where(eq(cliTokens.userId, 'b'));
  expect((await request('me', expired)).status).toBe(401);
});
it('excludes secrets and foreign accounts before pagination, search and direct reads', async () => {
  const token = await issue('a', library);
  const page = await (await request('snippets?limit=1&q=form', token)).json();
  expect(page.items).toHaveLength(1);
  const next = await (await request('snippets?cursor=' + page.nextCursor, token)).json();
  expect(next.items).toHaveLength(1);
  expect(next.nextCursor).toBeNull();
  expect((await request('snippets?limit=0', token)).status).toBe(400);
  expect((await request('snippets/bad', token)).status).toBe(404);
  for (const target of [other, secret]) {
    await expect(issue('a', { ...library, grant: `snippet:${target}` })).rejects.toThrow();
    for (const suffix of ['', '/manifest'])
      expect((await request('snippets/' + target + suffix, token)).status).toBe(404);
  }
  const inspect = await (await request('snippets/' + single, token)).json();
  expect(JSON.stringify(inspect)).not.toContain('private source');
  expect(await (await request('snippets/' + single + '/manifest', token)).json()).toMatchObject({
    code: 'private source',
    kind: 'single',
  });
});
it('supports clone-only snapshots, inventory and pinned revisions', async () => {
  const token = await issue('a', tokenForm.parse({ ...library, grant: 'snippet:' + id }));
  expect((await request('snippets', token)).status).toBe(403);
  expect((await request('snippets/' + single, token)).status).toBe(404);
  const meta = await (await request('snippets/' + id, token)).json();
  expect(meta.entries[0]).toEqual({ path: fixture.entries[0].path, bytes: 11 });
  const path = 'snippets/' + id + '/manifest?revision=';
  await db.update(snippets).set({ favorite: true }).where(eq(snippets.id, id));
  expect(await (await request(path + meta.revision, token)).json()).toEqual({
    ...fixture,
    revision: meta.revision,
  });
  expect((await request(path + 'old', token)).status).toBe(409);
});
it('limits collection discovery to the owner and grant', async () => {
  const personal = await issue('a', library);
  const scoped = await issue('a', { ...library, grant: `collection:${folder}` });
  const restricted = await issue('a', { ...library, grant: `snippet:${id}` });
  const second = crypto.randomUUID();
  await db.insert(collections).values([
    { id: second, userId: 'a', title: 'Extra' },
    { id: crypto.randomUUID(), userId: 'b', title: 'Example' },
  ]);
  const expected = { items: [{ id: folder, title: 'Example' }], nextCursor: null };
  expect(await (await request('collections?q=amp', personal)).json()).toEqual(expected);
  expect(await (await request('collections', scoped)).json()).toEqual(expected);
  expect((await request('collections', restricted)).status).toBe(403);
  expect((await request('collections?cursor=bad', personal)).status).toBe(400);
  const first = await (await request('collections?limit=1', personal)).json();
  const next = await (await request('collections?cursor=' + first.nextCursor, personal)).json();
  expect(next.items).toHaveLength(1);
  expect(next.items[0].id).not.toBe(first.items[0].id);
  await db.delete(collections).where(eq(collections.id, second));
});
it('rechecks collection membership on download', async () => {
  const token = await issue('a', { ...library, grant: `collection:${folder}` });
  expect((await settings('a')).folders).toHaveLength(1);
  expect(
    (await (await request('snippets?collectionId=' + folder, token)).json()).items,
  ).toHaveLength(1);
  await db.delete(links).where(eq(links.snippetId, id));
  expect((await request('snippets/' + id + '/manifest', token)).status).toBe(404);
});
it('limits each grant independently', () => {
  const allow = perMinute(1);
  expect(allow('one')).toBe(true);
  expect(allow('one')).toBe(false);
  expect(allow('two')).toBe(true);
});

it('binds a single-use code to the approving account, verifier and loopback port', async () => {
  const verifier = 'k'.repeat(43);
  const args = consent.parse({
    client_id: 'snippetbox-cli',
    response_type: 'code',
    redirect_uri: 'http://127.0.0.1:4567/callback',
    state: 'x'.repeat(24),
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
  for (const uri of [
    'https://example.com/callback',
    'http://127.0.0.1:80/callback',
    'http://127.0.0.1:99999/callback',
    'http://127.0.0.1:4567/callback/other',
  ])
    expect(consent.safeParse({ ...args, redirect_uri: uri }).success).toBe(false);
  await expect(approveCli({ data: { ...args, userId: 'b' } })).rejects.toThrow();
  const code = await approveCli({ data: { ...args, userId: 'a' } });
  const send = (changes: Record<string, string>) => {
    const body = new URLSearchParams({
      client_id: args.client_id,
      redirect_uri: args.redirect_uri,
      code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      ...changes,
    });
    return exchange(
      new Request('https://example.test/api/v1/token', {
        method: 'POST',
        body,
        headers: { 'content-length': String(body.toString().length) },
      }),
    );
  };
  expect((await send({ code_verifier: 'a'.repeat(43) })).status).toBe(400);
  expect((await send({ redirect_uri: 'http://127.0.0.1:4568/callback' })).status).toBe(400);
  expect((await send({ client_id: 'other' })).status).toBe(400);
  const success = await send({ device_name: 'Work PC' });
  expect((await cliSettings()).sessions[0]?.name).toBe('Work PC');
  expect(success.status).toBe(200);
  expect((await request('me', (await success.json()).access_token)).status).toBe(200);
  expect((await send({})).status).toBe(400);
  await revokeCliSessions({ data: null });
  expect((await cliSettings()).sessions).toHaveLength(0);
});
