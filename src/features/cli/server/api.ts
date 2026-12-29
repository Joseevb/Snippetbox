import { Result } from 'better-result';
import { and, asc, eq, gt, inArray, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import * as z from 'zod';

import { db } from '#/db/index';
import { collections, snippetsToCollections as links, snippets } from '#/db/schema';

import { perMinute } from './limit';
import { authenticate } from './tokens';

type Grant = NonNullable<Awaited<ReturnType<typeof authenticate>>>;
const query = z.strictObject({
  q: z.string().max(200).optional(),
  collectionId: z.uuid().optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
function within(userId: string, collectionId: string) {
  return inArray(
    snippets.id,
    db
      .select({ id: links.snippetId })
      .from(links)
      .where(and(eq(links.userId, userId), eq(links.collectionId, collectionId))),
  );
}
function accessible({ userId, scope, target }: Grant) {
  const restriction =
    scope === 'library'
      ? undefined
      : scope === 'snippet'
        ? eq(snippets.id, target ?? '')
        : within(userId, target ?? '');
  return and(eq(snippets.userId, userId), eq(snippets.secret, false), restriction);
}
function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Request-Id': crypto.randomUUID(),
      ...(status === 429 ? { 'Retry-After': '60' } : {}),
    },
  });
}
const collectionQuery = query.omit({ collectionId: true });
async function listCollections(grant: Grant, url: URL) {
  if (grant.scope === 'snippet') return reply({ error: 'insufficient_scope' }, 403);
  const parsed = collectionQuery.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return reply({ error: 'invalid_request' }, 400);
  const { q, cursor, limit } = parsed.data;
  const rows = await db
    .select({ id: collections.id, title: collections.title })
    .from(collections)
    .where(
      and(
        eq(collections.userId, grant.userId),
        grant.scope === 'collection' ? eq(collections.id, grant.target ?? '') : undefined,
        cursor ? gt(collections.id, cursor) : undefined,
        q ? sql`instr(lower(${collections.title}),lower(${q}))>0` : undefined,
      ),
    )
    .orderBy(asc(collections.id))
    .limit(limit + 1);
  const items = rows.slice(0, limit);
  return reply({ items, nextCursor: rows.length > limit ? items.at(-1)?.id : null });
}
async function list(grant: Grant, url: URL) {
  if (grant.scope === 'snippet') return reply({ error: 'insufficient_scope' }, 403);
  const parsed = query.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return reply({ error: 'invalid_request' }, 400);
  const { q, collectionId, cursor, limit } = parsed.data;
  const rows = await db
    .select({ id: snippets.id, title: snippets.title, language: snippets.language })
    .from(snippets)
    .where(
      and(
        accessible(grant),
        cursor ? gt(snippets.id, cursor) : undefined,
        collectionId ? within(grant.userId, collectionId) : undefined,
        q ? sql`instr(lower(${snippets.title}),lower(${q}))>0` : undefined,
      ),
    )
    .orderBy(asc(snippets.id))
    .limit(limit + 1);
  const items = rows.slice(0, limit);
  return reply({ items, nextCursor: rows.length > limit ? items.at(-1)?.id : null });
}
async function source(grant: Grant, id: string, download: boolean, url: URL) {
  const row = await db
    .select({
      code: snippets.code,
      files: snippets.files,
      language: snippets.language,
      title: snippets.title,
    })
    .from(snippets)
    .where(and(accessible(grant), eq(snippets.id, id)))
    .get();
  if (!row) return reply({ error: 'unavailable' }, 404);
  const payload = row.files.length
    ? { kind: 'tree', entries: row.files }
    : { kind: 'single', language: row.language, code: row.code };
  const revision = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  const requested = url.searchParams.get('revision');
  if (requested !== null && requested !== revision)
    return reply({ error: 'revision_changed' }, 409);
  const header = { schemaVersion: 1, id, revision };
  if (download) return reply({ ...header, ...payload });
  const entries = row.files.map(({ path, content }) => ({
    path,
    bytes: content === null ? null : Buffer.byteLength(content),
  }));
  const bytes = entries.length
    ? entries.reduce((n, x) => n + (x.bytes ?? 0), 0)
    : Buffer.byteLength(row.code);
  return reply({ ...header, title: row.title, kind: payload.kind, entries, bytes });
}
const allowRead = perMinute(120);
async function handle(request: Request) {
  const grant = await authenticate(request.headers.get('authorization'));
  if (!grant) return reply({ error: 'unauthorized' }, 401);
  if (!allowRead(grant.id)) return reply({ error: 'rate_limited' }, 429);
  const url = new URL(request.url);
  if (url.pathname === '/api/v1/me') {
    const { userId, name, scope, target, expiresAt, sessionId } = grant;
    return reply({ userId, name, scope, target, expiresAt, sessionId });
  }
  if (url.pathname === '/api/v1/collections') return listCollections(grant, url);
  if (url.pathname === '/api/v1/snippets') return list(grant, url);
  const match = /^\/api\/v1\/snippets\/([^/]+)(\/manifest)?$/.exec(url.pathname);
  const id = z.uuid().safeParse(match?.[1]);
  if (!id.success) return reply({ error: 'unavailable' }, 404);
  return source(grant, id.data, !!match?.[2], url);
}
export async function cliRequest(request: Request) {
  const result = await Result.tryPromise(() => handle(request));
  return result.isOk() ? result.value : reply({ error: 'server_error' }, 500);
}
