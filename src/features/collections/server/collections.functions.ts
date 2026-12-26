import type { Result } from 'better-result';

import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { matchError } from 'better-result';
import * as z from 'zod';

import {
  collectionInsertSchema,
  collectionUpdateSchema,
} from '#/features/collections/schemas/collection.schema';
import { ensureAuthenticated } from '#/lib/auth.middlerware.ts';

import type { CollectionError } from '../schemas/collection.error';

import { collectionsRepository } from './collections.repository';

const authenticatedGetServerFn = createServerFn({ method: 'GET' }).middleware([
  ensureAuthenticated,
]);

const authenticatedPostServerFn = createServerFn({ method: 'POST' }).middleware([
  ensureAuthenticated,
]);

function handleError(error: CollectionError): never {
  throw matchError(error, {
    CollectionNotFound: () => notFound(),
    CollectionPersistenceError: (e) => new Error('Internal server error', { cause: e.cause }),
  });
}

const unwrapResult = <T>(result: Result<T, CollectionError>): T =>
  result.match({
    ok: (value) => value,
    err: handleError,
  });

export const getUserCollections = authenticatedGetServerFn.handler(
  async ({
    context: {
      user: { id: userId },
    },
  }) => unwrapResult(await collectionsRepository.findAllByUserId(userId)),
);

export const getCollectionById = authenticatedGetServerFn
  .validator(z.object({ id: z.uuid() }))
  .handler(
    async ({
      data: { id },
      context: {
        user: { id: userId },
      },
    }) => unwrapResult(await collectionsRepository.findByIdAndUserId(id, userId)),
  );

export const createCollection = authenticatedPostServerFn
  .validator(collectionInsertSchema.extend({ snippetIds: z.array(z.uuid()).optional() }))
  .handler(async ({ data: { snippetIds, ...collection }, context: { user } }) =>
    unwrapResult(
      await collectionsRepository.create({ ...collection, userId: user.id }, snippetIds),
    ),
  );

export const updateCollection = authenticatedPostServerFn
  .validator(
    z.object({
      collectionId: z.uuid(),
      data: collectionUpdateSchema,
    }),
  )
  .handler(
    async ({
      data: { collectionId, data },
      context: {
        user: { id: userId },
      },
    }) => unwrapResult(await collectionsRepository.update(collectionId, userId, data)),
  );

export const deleteCollection = authenticatedPostServerFn
  .validator(z.object({ id: z.uuid() }))
  .handler(
    async ({
      data: { id },
      context: {
        user: { id: userId },
      },
      // oxlint-disable-next-line drizzle/enforce-delete-with-where
    }) => unwrapResult(await collectionsRepository.delete(id, userId)),
  );
