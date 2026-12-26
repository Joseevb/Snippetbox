import { Result } from 'better-result';
import { and, desc, eq } from 'drizzle-orm';

import type { WithoutManagedFields } from '#/lib/types.ts';

import { db } from '#/db/index.ts';
import { collections, snippetsToCollections } from '#/db/schema.ts';
import { collectionErrors } from '#/features/collections/schemas/collection.error';

type CollectionsInsert = typeof collections.$inferInsert;

type CreateCollectionsData = WithoutManagedFields<CollectionsInsert>;
type UpdateCollectionsData = Pick<CreateCollectionsData, 'title'>;

export const collectionsRepository = {
  findAllByUserId: async (userId: string) =>
    Result.tryPromise({
      try: () =>
        db
          .select()
          .from(collections)
          .where(eq(collections.userId, userId))
          .orderBy(desc(collections.updatedAt)),
      catch: (cause) => new collectionErrors.Persistence({ operation: 'select', cause }),
    }),

  findByIdAndUserId: (id: string, userId: string) =>
    Result.gen(async function* () {
      const collection = yield* Result.await(
        Result.tryPromise({
          try: () =>
            db
              .select()
              .from(collections)
              .where(and(eq(collections.id, id), eq(collections.userId, userId)))
              .limit(1)
              .then((rows) => rows.at(0)),
          catch: (cause) =>
            new collectionErrors.Persistence({
              operation: 'select',
              cause,
            }),
        }),
      );

      if (!collection) {
        return yield* new collectionErrors.NotFound({ collectionId: id });
      }

      return Result.ok(collection);
    }),

  create: (data: CreateCollectionsData, snippetIds: ReadonlyArray<string> = []) =>
    Result.tryPromise({
      try: () =>
        db.transaction(async (tx) => {
          const row = await tx.insert(collections).values(data).returning().get();
          // The composite foreign keys validate both owners before this transaction commits.
          const links = Array.from(new Set(snippetIds), (snippetId) => ({
            collectionId: row.id,
            snippetId,
            userId: data.userId,
          }));
          if (links.length) await tx.insert(snippetsToCollections).values(links).run();
          return [row];
        }),
      catch: (cause) => new collectionErrors.Persistence({ operation: 'create', cause }),
    }),

  update: (id: string, userId: string, data: UpdateCollectionsData) =>
    Result.gen(async function* () {
      const updatedCollection = yield* Result.await(
        Result.tryPromise({
          try: () =>
            db
              .update(collections)
              .set(data)
              .where(and(eq(collections.id, id), eq(collections.userId, userId)))
              .returning()
              .then((rows) => rows.at(0)),
          catch: (cause) =>
            new collectionErrors.Persistence({
              operation: 'update',
              cause,
            }),
        }),
      );

      if (!updatedCollection) {
        return yield* new collectionErrors.NotFound({ collectionId: id });
      }

      return Result.ok(updatedCollection);
    }),

  delete: (id: string, userId: string) =>
    Result.tryPromise({
      try: () =>
        db
          .delete(collections)
          .where(and(eq(collections.id, id), eq(collections.userId, userId)))
          .returning({ id: collections.id }),
      catch: (cause) =>
        new collectionErrors.Persistence({
          operation: 'delete',
          cause,
        }),
    }),
} as const;
