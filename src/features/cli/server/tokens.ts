import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';

import { db } from '#/db/index';
import { cliSessions, cliTokens, collections, snippets, users } from '#/db/schema';

import type { TokenForm } from '../schema';

import { digest } from './sessions';

const ordinary = (userId: string) => and(eq(snippets.userId, userId), eq(snippets.secret, false));
export async function settings(userId: string) {
  const [tokens, items, folders, sessions] = await Promise.all([
    db
      .select({
        id: cliTokens.id,
        name: cliTokens.name,
        scope: cliTokens.scope,
        target: cliTokens.target,
        expiresAt: cliTokens.expiresAt,
        lastUsedAt: cliTokens.lastUsedAt,
      })
      .from(cliTokens)
      .leftJoin(cliSessions, eq(cliSessions.tokenId, cliTokens.id))
      .where(and(eq(cliTokens.userId, userId), isNull(cliSessions.tokenId)))
      .orderBy(asc(cliTokens.createdAt)),
    db
      .select({ id: snippets.id, title: snippets.title })
      .from(snippets)
      .where(ordinary(userId))
      .orderBy(asc(snippets.title)),
    db
      .select({ id: collections.id, title: collections.title })
      .from(collections)
      .where(eq(collections.userId, userId))
      .orderBy(asc(collections.title)),
    db
      .select({
        id: cliTokens.id,
        name: cliTokens.name,
        createdAt: cliTokens.createdAt,
        lastUsedAt: cliTokens.lastUsedAt,
        expiresAt: cliSessions.expiresAt,
        idleUntil: cliSessions.idleUntil,
      })
      .from(cliTokens)
      .innerJoin(cliSessions, eq(cliSessions.tokenId, cliTokens.id))
      .where(and(eq(cliTokens.userId, userId), gt(cliSessions.idleUntil, new Date())))
      .orderBy(asc(cliTokens.createdAt)),
  ]);
  return { tokens, items, folders, sessions };
}
export async function issue(userId: string, { name, days, grant }: TokenForm) {
  const scope =
    grant === 'library' ? 'library' : grant.startsWith('snippet:') ? 'snippet' : 'collection';
  const target = scope === 'library' ? null : grant.slice(scope.length + 1);
  if (target) {
    const resource =
      scope === 'snippet'
        ? await db
            .select({ id: snippets.id })
            .from(snippets)
            .where(and(ordinary(userId), eq(snippets.id, target)))
            .get()
        : await db
            .select({ id: collections.id })
            .from(collections)
            .where(and(eq(collections.userId, userId), eq(collections.id, target)))
            .get();
    if (!resource) throw new Error('Resource unavailable');
  }
  const token = 'sbx_' + randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + Number(days) * 86400000);
  await db
    .insert(cliTokens)
    .values({ userId, name, digest: digest(token), scope, target, expiresAt });
  return token;
}
export async function revoke(userId: string, id: string) {
  await db.delete(cliTokens).where(and(eq(cliTokens.id, id), eq(cliTokens.userId, userId)));
}
export async function authenticate(header: string | null) {
  if (!header || !/^Bearer sbx_[A-Za-z0-9_-]{43}$/i.test(header)) return;
  const row = await db
    .select({
      id: cliTokens.id,
      sessionId: cliSessions.tokenId,
      userId: cliTokens.userId,
      name: users.name,
      scope: cliTokens.scope,
      target: cliTokens.target,
      expiresAt: cliTokens.expiresAt,
      lastUsedAt: cliTokens.lastUsedAt,
    })
    .from(cliTokens)
    .leftJoin(cliSessions, eq(cliSessions.tokenId, cliTokens.id))
    .innerJoin(users, eq(users.id, cliTokens.userId))
    .where(and(eq(cliTokens.digest, digest(header.slice(7))), gt(cliTokens.expiresAt, new Date())))
    .get();
  if (row && (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60000))
    await db.update(cliTokens).set({ lastUsedAt: new Date() }).where(eq(cliTokens.id, row.id));
  return row;
}

// Expired access tokens may still log their own device out, never read data.
export async function logout(header: string | null) {
  if (!header || !/^Bearer sbx_[A-Za-z0-9_-]{43}$/i.test(header)) return;
  await db.delete(cliTokens).where(eq(cliTokens.digest, digest(header.slice(7))));
}
