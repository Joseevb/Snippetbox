import type { Result } from 'better-result';

import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { matchError } from 'better-result';

import { ensureAuthenticated } from '#/lib/auth.middlerware.ts';

import type { SnippetViewError } from '../schemas/snippet-view.error';

import { snippetViewInsertSchema } from '../schemas/snippet-view.schema';
import { snippetViewsRepository } from './snippet-views.repository';

const authenticatedGetServerFn = createServerFn({ method: 'GET' }).middleware([
  ensureAuthenticated,
]);

const authenticatedPostServerFn = createServerFn({ method: 'POST' }).middleware([
  ensureAuthenticated,
]);

function handleError(error: SnippetViewError): never {
  throw matchError(error, {
    SnippetViewNotFound: () => notFound(),
    SnippetViewPersistenceError: (e) => new Error('Internal server error', { cause: e.cause }),
  });
}

const unwrapResult = <T>(result: Result<T, SnippetViewError>): T =>
  result.match({
    ok: (value) => value,
    err: handleError,
  });

export const getUserSnippetViews = authenticatedGetServerFn.handler(async ({ context: { user } }) =>
  unwrapResult(await snippetViewsRepository.findAllByUserId(user.id)),
);

export const recordSnippetView = authenticatedPostServerFn
  .validator(snippetViewInsertSchema)
  .handler(async ({ data, context: { user } }) =>
    unwrapResult(await snippetViewsRepository.record({ ...data, userId: user.id })),
  );

export const removeSnippetView = authenticatedPostServerFn
  .validator(snippetViewInsertSchema)
  .handler(async ({ data, context: { user } }) =>
    unwrapResult(await snippetViewsRepository.remove({ ...data, userId: user.id })),
  );
