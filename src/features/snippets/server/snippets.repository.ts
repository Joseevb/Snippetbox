import { Result } from 'better-result';
import { and, desc, eq } from 'drizzle-orm';

import type { WithoutManagedFields } from '#/lib/types.ts';

import { db } from '#/db/index.ts';
import { snippets, snippetsToCollections } from '#/db/schema.ts';
import { snippetErrors } from '#/features/snippets/schemas/snippet.error';

type SnippetsInsert = typeof snippets.$inferInsert;

type CreateSnippetsData = WithoutManagedFields<SnippetsInsert>;
type UpdateSnippetsData = {
  [K in Exclude<keyof CreateSnippetsData, 'userId'>]?: CreateSnippetsData[K] | undefined;
};

function membershipRows(snippetId: string, userId: string, collectionIds: ReadonlyArray<string>) {
  return Array.from(new Set(collectionIds), (collectionId) => ({
    snippetId,
    collectionId,
    userId,
  }));
}

export const snippetsRepository = {
  findAllByUserId: async (userId: string) =>
    Result.tryPromise({
      try: () =>
        db
          .select()
          .from(snippets)
          .where(eq(snippets.userId, userId))
          .orderBy(desc(snippets.updatedAt)),
      catch: (cause) => new snippetErrors.Persistence({ operation: 'select', cause }),
    }),

  findByIdAndUserId: (id: string, userId: string) =>
    Result.gen(async function* () {
      const snippet = yield* Result.await(
        Result.tryPromise({
          try: () =>
            db
              .select()
              .from(snippets)
              .where(and(eq(snippets.id, id), eq(snippets.userId, userId)))
              .limit(1)
              .then((rows) => rows.at(0)),
          catch: (cause) =>
            new snippetErrors.Persistence({
              operation: 'select',
              cause,
            }),
        }),
      );

      if (!snippet) {
        yield* new snippetErrors.NotFound({ snippetId: id });
      }

      return Result.ok(snippet);
    }),

  create: (data: CreateSnippetsData, collectionIds: ReadonlyArray<string> = []) =>
    Result.tryPromise({
      try: () =>
        db.transaction(async (tx) => {
          const row = await tx.insert(snippets).values(data).returning().get();
          // The composite foreign keys validate both owners before this transaction commits.
          const links = membershipRows(row.id, data.userId, collectionIds);
          if (links.length) await tx.insert(snippetsToCollections).values(links).run();
          return [row];
        }),
      catch: (cause) => new snippetErrors.Persistence({ operation: 'create', cause }),
    }),

  replace: (
    id: string,
    userId: string,
    data: Pick<
      typeof snippets.$inferSelect,
      'title' | 'description' | 'language' | 'code' | 'files'
    >,
    collectionIds: ReadonlyArray<string>,
  ) =>
    Result.tryPromise({
      try: () =>
        db.transaction(async (tx) => {
          const row = await tx
            .update(snippets)
            .set(data)
            .where(
              and(eq(snippets.id, id), eq(snippets.userId, userId), eq(snippets.secret, false)),
            )
            .returning()
            .get();
          if (!row) return undefined;
          await tx
            .delete(snippetsToCollections)
            .where(
              and(
                eq(snippetsToCollections.snippetId, id),
                eq(snippetsToCollections.userId, userId),
              ),
            )
            .run();
          const links = membershipRows(id, userId, collectionIds);
          if (links.length) await tx.insert(snippetsToCollections).values(links).run();
          return row;
        }),
      catch: (cause) => new snippetErrors.Persistence({ operation: 'update', cause }),
    }),
  update: (id: string, userId: string, data: UpdateSnippetsData) =>
    Result.gen(async function* () {
      const updatedSnippet = yield* Result.await(
        Result.tryPromise({
          try: () =>
            db
              .update(snippets)
              .set(data)
              .where(
                and(
                  eq(snippets.id, id),
                  eq(snippets.userId, userId),
                  Object.keys(data).every((key) => key === 'favorite')
                    ? undefined
                    : eq(snippets.secret, false),
                ),
              )
              .returning()
              .then((rows) => rows.at(0)),
          catch: (cause) =>
            new snippetErrors.Persistence({
              operation: 'update',
              cause,
            }),
        }),
      );

      if (!updatedSnippet) {
        yield* new snippetErrors.NotFound({ snippetId: id });
      }

      return Result.ok(updatedSnippet);
    }),

  delete: (id: string, userId: string) =>
    Result.tryPromise({
      try: () =>
        db
          .delete(snippets)
          .where(and(eq(snippets.id, id), eq(snippets.userId, userId)))
          .returning({ id: snippets.id }),
      catch: (cause) =>
        new snippetErrors.Persistence({
          operation: 'delete',
          cause,
        }),
    }),
} as const;
