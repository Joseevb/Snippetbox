import type { Result } from 'better-result';

import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { matchError } from 'better-result';
import * as z from 'zod';

import {
  snippetFormSchema,
  snippetInsertSchema,
  snippetUpdateSchema,
  validateContent,
} from '#/features/snippets/schemas/snippet.schema';
import { ensureAuthenticated } from '#/lib/auth.middlerware.ts';

import type { SnippetError } from '../schemas/snippet.error';

import { snippetsRepository } from './snippets.repository';

const authenticatedGetServerFn = createServerFn({ method: 'GET' }).middleware([
  ensureAuthenticated,
]);

const authenticatedPostServerFn = createServerFn({ method: 'POST' }).middleware([
  ensureAuthenticated,
]);

function handleError(error: SnippetError): never {
  throw matchError(error, {
    SnippetNotFound: () => notFound(),
    SnippetPersistenceError: (e) => new Error('Internal server error', { cause: e.cause }),
  });
}

const unwrapResult = <T>(result: Result<T, SnippetError>): T =>
  result.match({
    ok: (value) => value,
    err: handleError,
  });

export const getUserSnippets = authenticatedGetServerFn.handler(
  async ({
    context: {
      user: { id: userId },
    },
  }) => unwrapResult(await snippetsRepository.findAllByUserId(userId)),
);

export const getSnippetById = authenticatedGetServerFn
  .validator(z.object({ id: z.uuid() }))
  .handler(
    async ({
      data: { id },
      context: {
        user: { id: userId },
      },
    }) => unwrapResult(await snippetsRepository.findByIdAndUserId(id, userId)),
  );

export const createSnippet = authenticatedPostServerFn
  .validator(
    snippetInsertSchema
      .extend({ collectionIds: z.array(z.uuid()).optional() })
      .superRefine(validateContent),
  )
  .handler(async ({ data: { collectionIds, ...snippet }, context: { user } }) =>
    unwrapResult(await snippetsRepository.create({ ...snippet, userId: user.id }, collectionIds)),
  );

export const replaceSnippet = authenticatedPostServerFn
  .validator(
    z.object({
      snippetId: z.uuid(),
      values: snippetFormSchema.safeExtend({ collectionIds: z.array(z.uuid()) }),
    }),
  )
  .handler(
    async ({
      data: {
        snippetId,
        values: { collectionIds, ...fields },
      },
      context: { user },
    }) => {
      const row = unwrapResult(
        await snippetsRepository.replace(snippetId, user.id, fields, collectionIds),
      );
      if (!row) throw notFound();
      return row;
    },
  );

export const updateSnippet = authenticatedPostServerFn
  .validator(
    z.object({
      snippetId: z.uuid(),
      data: snippetUpdateSchema,
    }),
  )
  .handler(
    async ({
      data: { snippetId, data },
      context: {
        user: { id: userId },
      },
    }) => unwrapResult(await snippetsRepository.update(snippetId, userId, data)),
  );

export const deleteSnippet = authenticatedPostServerFn
  .validator(z.object({ id: z.uuid() }))
  .handler(
    async ({
      data: { id },
      context: {
        user: { id: userId },
      },
      // oxlint-disable-next-line drizzle/enforce-delete-with-where
    }) => unwrapResult(await snippetsRepository.delete(id, userId)),
  );
