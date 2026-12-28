import type { z } from 'zod';

import { Result } from 'better-result';
import { and, eq, gt, lte } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';

import { db } from '#/db/index';
import { cliCodes } from '#/db/schema';

import type { exchangeForm } from '../schema';

import { consent, tokenRequest } from '../schema';
import { beginSession, digest, rotate } from './sessions';

export async function authorize(userId: string, input: z.infer<typeof consent>) {
  const data = consent.parse(input);
  const code = randomBytes(32).toString('base64url');
  await db.delete(cliCodes).where(lte(cliCodes.expiresAt, new Date()));
  await db.insert(cliCodes).values({
    digest: digest(code),
    userId,
    challenge: data.code_challenge,
    redirectUri: data.redirect_uri,
    expiresAt: new Date(Date.now() + 60000),
  });
  return code;
}
async function redeem(data: z.infer<typeof exchangeForm>) {
  const challenge = createHash('sha256').update(data.code_verifier).digest('base64url');
  return db.transaction(async (tx) => {
    const row = await tx
      .delete(cliCodes)
      .where(
        and(
          eq(cliCodes.digest, digest(data.code)),
          eq(cliCodes.challenge, challenge),
          eq(cliCodes.redirectUri, data.redirect_uri),
          gt(cliCodes.expiresAt, new Date()),
        ),
      )
      .returning({ userId: cliCodes.userId })
      .get();
    return row ? beginSession(tx, row.userId, data.device_name) : null;
  });
}
export async function exchange(request: Request) {
  const respond = (body: unknown, status: number) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (
    !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
    Number(request.headers.get('content-length') ?? Infinity) > 4096
  )
    return respond({ error: 'invalid_request' }, 400);
  const parsed = tokenRequest.safeParse(
    Object.fromEntries(new URLSearchParams(await request.text())),
  );
  if (!parsed.success) return respond({ error: 'invalid_request' }, 400);
  const result = await Result.tryPromise(() =>
    parsed.data.grant_type === 'refresh_token'
      ? rotate(parsed.data.refresh_token)
      : redeem(parsed.data),
  );
  if (result.isErr()) return respond({ error: 'server_error' }, 500);
  return result.value ? respond(result.value, 200) : respond({ error: 'invalid_grant' }, 400);
}
