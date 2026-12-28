import { and, eq, inArray, isNull, lte } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';

import { db } from '#/db/index';
import { cliRefreshTokens, cliSessions, cliTokens } from '#/db/schema';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
const hour = 3600000;
const day = 24 * hour;
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');

function credentials(now: number, end: number) {
  const access = 'sbx_' + randomBytes(32).toString('base64url');
  const refresh = 'sbxr_' + randomBytes(32).toString('base64url');
  const expiresAt = new Date(Math.min(now + hour, end));
  const idleUntil = new Date(Math.min(now + 30 * day, end));
  return {
    expiresAt,
    idleUntil,
    accessDigest: digest(access),
    refreshDigest: digest(refresh),
    response: {
      access_token: access,
      refresh_token: refresh,
      token_type: 'Bearer',
      expires_in: Math.floor((expiresAt.getTime() - now) / 1000),
      refresh_expires_in: Math.floor((idleUntil.getTime() - now) / 1000),
    },
  };
}
export async function beginSession(tx: Transaction, userId: string, name = 'CLI browser login') {
  const now = Date.now();
  // Prune expired replay history without touching other accounts or personal tokens.
  const expired = tx
    .select({ id: cliSessions.tokenId })
    .from(cliSessions)
    .where(lte(cliSessions.idleUntil, new Date(now)));
  await tx
    .delete(cliTokens)
    .where(and(eq(cliTokens.userId, userId), inArray(cliTokens.id, expired)));
  const end = now + 90 * day;
  const pair = credentials(now, end);
  const tokenId = crypto.randomUUID();
  await tx.insert(cliTokens).values({
    id: tokenId,
    userId,
    name,
    scope: 'library',
    digest: pair.accessDigest,
    expiresAt: pair.expiresAt,
    lastUsedAt: new Date(now),
  });
  await tx
    .insert(cliSessions)
    .values({ tokenId, expiresAt: new Date(end), idleUntil: pair.idleUntil });
  await tx.insert(cliRefreshTokens).values({ tokenId, digest: pair.refreshDigest });
  return pair.response;
}

export function rotate(refresh: string) {
  const hash = digest(refresh);
  return db.transaction(async (tx) => {
    const now = Date.now();
    // Claim once in the same write transaction as replacement. A replay must
    // commit revocation, so return invalid_grant instead of throwing.
    const claimed = await tx
      .update(cliRefreshTokens)
      .set({ consumedAt: new Date(now) })
      .where(and(eq(cliRefreshTokens.digest, hash), isNull(cliRefreshTokens.consumedAt)))
      .returning({ tokenId: cliRefreshTokens.tokenId })
      .get();
    if (!claimed) {
      await tx
        .delete(cliTokens)
        .where(
          inArray(
            cliTokens.id,
            tx
              .select({ id: cliRefreshTokens.tokenId })
              .from(cliRefreshTokens)
              .where(eq(cliRefreshTokens.digest, hash)),
          ),
        );
      return null;
    }
    const { tokenId } = claimed;
    const session = await tx
      .select()
      .from(cliSessions)
      .where(eq(cliSessions.tokenId, tokenId))
      .get();
    if (
      !session ||
      session.idleUntil.getTime() <= now ||
      session.expiresAt.getTime() - now < 1000
    ) {
      await tx.delete(cliTokens).where(eq(cliTokens.id, tokenId));
      return null;
    }
    const pair = credentials(now, session.expiresAt.getTime());
    await tx
      .update(cliSessions)
      .set({ idleUntil: pair.idleUntil })
      .where(eq(cliSessions.tokenId, tokenId));
    await tx
      .update(cliTokens)
      .set({ digest: pair.accessDigest, expiresAt: pair.expiresAt, lastUsedAt: new Date(now) })
      .where(eq(cliTokens.id, tokenId));
    await tx.insert(cliRefreshTokens).values({ tokenId, digest: pair.refreshDigest });
    return pair.response;
  });
}
export async function revokeSessions(userId: string, id: string | null) {
  await db
    .delete(cliTokens)
    .where(
      and(
        eq(cliTokens.userId, userId),
        id ? eq(cliTokens.id, id) : undefined,
        inArray(cliTokens.id, db.select({ id: cliSessions.tokenId }).from(cliSessions)),
      ),
    );
}
