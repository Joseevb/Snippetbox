import { Result } from 'better-result';
import { createHmac, timingSafeEqual } from 'node:crypto';

import type { Grant } from '../schema';

import { grantSchema } from '../schema';

function signature(body: string, key: string) {
  return createHmac('sha256', key).update('snippetbox:share:v1:').update(body).digest('base64url');
}
export function sign(grant: Grant, key: string) {
  const body = Buffer.from(JSON.stringify(grant)).toString('base64url');
  return body + '.' + signature(body, key);
}
export function verify(token: string, key: string) {
  const [body, mac, extra] = token.split('.');
  if (!body || !mac || extra !== undefined || !/^[A-Za-z0-9_-]{43}$/.test(mac)) return null;
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(signature(body, key)))) return null;
  const result = Result.try(() =>
    grantSchema.parse(JSON.parse(Buffer.from(body, 'base64url').toString())),
  );
  if (result.isErr()) return null;
  const grant = result.value;
  return grant.expires !== null && grant.expires <= Date.now() ? null : grant;
}
