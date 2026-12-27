import { and, asc, eq, gt } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';

import { db } from '#/db/index';
import { cliTokens, collections, snippets, users } from '#/db/schema';

import type { TokenForm } from '../schema';

export const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const ordinary = (userId: string) => and(eq(snippets.userId, userId), eq(snippets.secret, false));
export async function settings(userId: string) {
  const [tokens, items, folders] = await Promise.all([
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
      .where(eq(cliTokens.userId, userId))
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
  ]);
  return { tokens, items, folders };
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
      userId: cliTokens.userId,
      name: users.name,
      scope: cliTokens.scope,
      target: cliTokens.target,
      expiresAt: cliTokens.expiresAt,
      lastUsedAt: cliTokens.lastUsedAt,
    })
    .from(cliTokens)
    .innerJoin(users, eq(users.id, cliTokens.userId))
    .where(and(eq(cliTokens.digest, digest(header.slice(7))), gt(cliTokens.expiresAt, new Date())))
    .get();
  if (row && (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60000))
    await db.update(cliTokens).set({ lastUsedAt: new Date() }).where(eq(cliTokens.id, row.id));
  return row;
}
