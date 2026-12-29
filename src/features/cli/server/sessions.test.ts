import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vite-plus/test';

import { db } from '#/db/index';
import { cliRefreshTokens, cliTokens, users } from '#/db/schema';
import { closeTestDatabase, migrateTestDatabase } from '#/db/testing';

import { exchange } from './oauth';
import { beginSession, revokeSessions, rotate } from './sessions';
import { authenticate, issue, logout, settings } from './tokens';

vi.mock('#/env', async () => (await import('#/db/testing')).createTestEnv());
const day = 86400000;
const start = (owner = 'owner') => db.transaction((tx) => beginSession(tx, owner));
const auth = (token: string) => authenticate('Bearer ' + token);
function refresh(token: string) {
  const body = new URLSearchParams({
    client_id: 'snippetbox-cli',
    grant_type: 'refresh_token',
    refresh_token: token,
  });
  return exchange(
    new Request('https://example.test/api/v1/token', {
      method: 'POST',
      body,
      headers: { 'content-length': String(body.toString().length) },
    }),
  );
}
beforeAll(async () => {
  await migrateTestDatabase(db);
  await db.insert(users).values(
    ['owner', 'other'].map((id) => ({
      id,
      name: id,
      email: id + '@example.test',
      createdAt: new Date(),
    })),
  );
});
afterEach(async () => {
  vi.useRealTimers();
  for (const userId of ['owner', 'other'])
    await db.delete(cliTokens).where(eq(cliTokens.userId, userId));
});
afterAll(() => closeTestDatabase(db));
it('rotates both secrets once and revokes the whole session on replay', async () => {
  const initial = await start();
  const another = await start();
  const old = await auth(initial.access_token);
  expect(initial.expires_in).toBe(3600);
  expect(initial.refresh_expires_in).toBe(30 * 86400);
  const response = await refresh(initial.refresh_token);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const next = await response.json();
  expect(next.refresh_token).not.toBe(initial.refresh_token);
  expect(next.access_token).not.toBe(initial.access_token);
  expect(await auth(initial.access_token)).toBeUndefined();
  expect((await auth(next.access_token))?.sessionId).toBe(old?.sessionId);
  const stored = await db.select().from(cliRefreshTokens);
  expect(JSON.stringify(stored)).not.toContain('sbxr_');
  expect((await refresh(initial.refresh_token)).status).toBe(400);
  expect(await auth(next.access_token)).toBeUndefined();
  expect(await rotate(next.refresh_token)).toBeNull();
  expect(await auth(another.access_token)).toBeDefined();
});
it('keeps sessions isolated by owner and excludes personal tokens from bulk revocation', async () => {
  const a = await start(),
    b = await start(),
    other = await start('other');
  const personal = await issue('owner', { grant: 'library', days: '1', name: 'CI' });
  const account = await settings('owner');
  expect(account.tokens).toHaveLength(1);
  expect(account.sessions).toHaveLength(2);
  const id = (await auth(a.access_token))!.id;
  await revokeSessions('other', id);
  expect(await auth(a.access_token)).toBeDefined();
  await revokeSessions('owner', id);
  expect(await rotate(a.refresh_token)).toBeNull();
  expect(await auth(b.access_token)).toBeDefined();
  await revokeSessions('owner', null);
  expect(await auth(b.access_token)).toBeUndefined();
  expect(await auth(other.access_token)).toBeDefined();
  expect(await auth(personal)).toBeDefined();
  expect((await refresh(personal)).status).toBe(400);
});
it('logs out even when the access token expired', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const pair = await start();
  vi.setSystemTime(Date.now() + day);
  expect(await auth(pair.access_token)).toBeUndefined();
  await logout('Bearer ' + pair.access_token);
  expect(await rotate(pair.refresh_token)).toBeNull();
});
it('expires after 30 days idle and clamps access and rotation to day 90', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const now = Date.now();
  const idle = await start();
  let current = await start();
  for (const days of [25, 50, 75]) {
    vi.setSystemTime(now + days * day);
    const next = await rotate(current.refresh_token);
    expect(next).not.toBeNull();
    current = next!;
  }
  expect(await rotate(idle.refresh_token)).toBeNull();
  vi.setSystemTime(now + 90 * day - 20000);
  const last = await rotate(current.refresh_token);
  expect(last).toMatchObject({ expires_in: 20, refresh_expires_in: 20 });
  vi.setSystemTime(now + 90 * day);
  expect(await rotate(last!.refresh_token)).toBeNull();
  expect(await auth(last!.access_token)).toBeUndefined();
});
