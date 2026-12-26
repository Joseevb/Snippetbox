import { createServerFn } from '@tanstack/react-start';

import { ensureAuthenticated } from '#/lib/auth.middlerware';

import { editSchema, inviteSchema, targetSchema, tokenSchema } from '../schema';
import { editShared, issueLink, readLink, revokeLinks } from './repository';

const authenticated = createServerFn({ method: 'POST' }).middleware([ensureAuthenticated]);
export const createShare = authenticated
  .validator(inviteSchema)
  .handler(({ data, context }) => issueLink(data, context.user.id));
export const revokeShare = authenticated
  .validator(targetSchema)
  .handler(({ data, context }) => revokeLinks(data, context.user.id));
export const loadShare = createServerFn({ method: 'POST' })
  .validator(tokenSchema)
  .handler(({ data }) => readLink(data));
export const saveShared = authenticated
  .validator(editSchema)
  .handler(({ data }) => editShared(data));
