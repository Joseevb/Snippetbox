import type { Result } from 'better-result';

import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { matchError } from 'better-result';

import { ensureAuthenticated } from '#/lib/auth.middlerware.ts';

import type { SnippetCollectionError } from '../schemas/snippet-collection.error';

import { snippetCollectionInsertSchema } from '../schemas/snippet-collection.schema';
import { snippetCollectionsRepository } from './snippet-collections.repository';

const authenticatedGetServerFn = createServerFn({ method: 'GET' }).middleware([
  ensureAuthenticated,
]);

const authenticatedPostServerFn = createServerFn({ method: 'POST' }).middleware([
  ensureAuthenticated,
]);

function handleError(error: SnippetCollectionError): never {
  throw matchError(error, {
    SnippetCollectionNotFound: () => notFound(),
    SnippetCollectionPersistenceError: (e) =>
      new Error('Internal server error', { cause: e.cause }),
  });
}

const unwrapResult = <T>(result: Result<T, SnippetCollectionError>): T =>
  result.match({
    ok: (value) => value,
    err: handleError,
  });

export const getCollectionSnippets = authenticatedGetServerFn
  .validator(snippetCollectionInsertSchema.pick({ collectionId: true }))
  .handler(async ({ data, context: { user } }) =>
    unwrapResult(
      await snippetCollectionsRepository.findSnippetsByCollectionId(data.collectionId, user.id),
    ),
  );

export const getSnippetCollections = authenticatedGetServerFn
  .validator(snippetCollectionInsertSchema.pick({ snippetId: true }))
  .handler(async ({ data, context: { user } }) =>
    unwrapResult(
      await snippetCollectionsRepository.findCollectionsBySnippetId(data.snippetId, user.id),
    ),
  );

export const addSnippetToCollection = authenticatedPostServerFn
  .validator(snippetCollectionInsertSchema)
  .handler(async ({ data, context: { user } }) =>
    unwrapResult(await snippetCollectionsRepository.add({ ...data, userId: user.id })),
  );

export const removeSnippetFromCollection = authenticatedPostServerFn
  .validator(snippetCollectionInsertSchema)
  .handler(async ({ data, context: { user } }) =>
    unwrapResult(await snippetCollectionsRepository.remove({ ...data, userId: user.id })),
  );

export const getUserMemberships = authenticatedGetServerFn.handler(async ({ context: { user } }) =>
  unwrapResult(await snippetCollectionsRepository.findAllByUserId(user.id)),
);
