import { createServerFn } from '@tanstack/react-start';
import * as z from 'zod';

import { ensureAuthenticated } from '#/lib/auth.middlerware';

import { consent, tokenForm } from '../schema';
import { perMinute } from './limit';
import { authorize } from './oauth';
import { revokeSessions } from './sessions';
import { issue, revoke, settings } from './tokens';

const allowIssue = perMinute(10);
const post = createServerFn({ method: 'POST' }).middleware([ensureAuthenticated]);
export const cliSettings = post.handler(({ context }) => settings(context.user.id));
export const createToken = post.validator(tokenForm).handler(({ context, data }) => {
  if (!allowIssue(context.user.id)) throw new Error('Too many tokens');
  if (Date.now() - context.session.createdAt.getTime() > 900000) return null;
  return issue(context.user.id, data);
});
export const revokeToken = post
  .validator(z.uuid())
  .handler(({ context, data }) => revoke(context.user.id, data));

export const approveCli = post
  .validator(consent.extend({ userId: z.string() }))
  .handler(async ({ context, data }) => {
    if (data.userId !== context.user.id || !allowIssue(context.user.id))
      throw new Error('Review the account and try again');
    return authorize(context.user.id, data);
  });

export const revokeCliSessions = post
  .validator(z.uuid().nullable())
  .handler(({ context, data }) => revokeSessions(context.user.id, data));
