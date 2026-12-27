import { afterAll, beforeAll, expect, it, vi } from 'vite-plus/test';

import { db } from '#/db/index';
import { users } from '#/db/schema';
import { closeTestDatabase, migrateTestDatabase } from '#/db/testing';
import { Route as api } from '#/routes/api/v1/$';
import { Route as revoke } from '#/routes/api/v1/revoke';
import { Route as token } from '#/routes/api/v1/token';

import { issue } from './tokens';

vi.mock('#/env', async () => (await import('#/db/testing')).createTestEnv());
beforeAll(async () => {
  await migrateTestDatabase(db);
  await db
    .insert(users)
    .values({ id: 'demo', email: 'demo@example.org', name: 'test', createdAt: new Date() });
});
afterAll(() => closeTestDatabase(db));

type Handler = (ctx: { request: Request }) => Promise<Response>;
function handler(options: unknown, method: string) {
  const route = options as { server: { handlers: Record<string, Handler> } };
  const fn = route.server.handlers[method];
  if (!fn) throw new Error('Missing handler');
  return fn;
}
it('revokes only the supplied bearer credential, without accepting session cookies', async () => {
  const auth = await issue('demo', { grant: 'library', days: '1', name: 'Demo' });
  const headers = { Authorization: 'Bearer ' + auth };
  const me = () =>
    handler(
      api.options,
      'GET',
    )({ request: new Request('https://example.test/api/v1/me', { headers }) });
  const post = (path: string, withToken: boolean) => ({
    request: new Request('https://example.test/api/v1/' + path, {
      method: 'POST',
      headers: withToken ? headers : { Cookie: 'session=example' },
    }),
  });
  expect((await handler(token.options, 'POST')(post('token', false))).status).toBe(400);
  const logout = handler(revoke.options, 'POST');
  expect((await logout(post('revoke', false))).status).toBe(204);
  expect((await me()).status).toBe(200);
  expect((await logout(post('revoke', true))).status).toBe(204);
  expect((await me()).status).toBe(401);
});
