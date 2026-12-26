import { Result } from 'better-result';
import { and, desc, eq } from 'drizzle-orm';

import { db } from '#/db/index.ts';
import { collections, snippetsToCollections as memberships, snippets } from '#/db/schema.ts';

import { snippetCollectionErrors } from '../schemas/snippet-collection.error';

type Membership = Omit<typeof memberships.$inferInsert, 'createdAt'>;

export const snippetCollectionsRepository = {
  findAllByUserId: (userId: string) =>
    Result.tryPromise({
      try: () =>
        db
          .select({ snippetId: memberships.snippetId, collectionId: memberships.collectionId })
          .from(memberships)
          .where(eq(memberships.userId, userId)),
      catch: (cause) => new snippetCollectionErrors.Persistence({ operation: 'select', cause }),
    }),
  findSnippetsByCollectionId: (collectionId: string, userId: string) =>
    Result.tryPromise({
      try: () =>
        db
          .select({ snippet: snippets })
          .from(memberships)
          .innerJoin(
            snippets,
            and(eq(snippets.id, memberships.snippetId), eq(snippets.userId, memberships.userId)),
          )
          .where(and(eq(memberships.collectionId, collectionId), eq(memberships.userId, userId)))
          .orderBy(desc(memberships.createdAt))
          .then((rows) => rows.map((row) => row.snippet)),
      catch: (cause) => new snippetCollectionErrors.Persistence({ operation: 'select', cause }),
    }),
  findCollectionsBySnippetId: (snippetId: string, userId: string) =>
    Result.tryPromise({
      try: () =>
        db
          .select({ collection: collections })
          .from(memberships)
          .innerJoin(
            collections,
            and(
              eq(collections.id, memberships.collectionId),
              eq(collections.userId, memberships.userId),
            ),
          )
          .where(and(eq(memberships.snippetId, snippetId), eq(memberships.userId, userId)))
          .orderBy(desc(memberships.createdAt))
          .then((rows) => rows.map((row) => row.collection)),
      catch: (cause) => new snippetCollectionErrors.Persistence({ operation: 'select', cause }),
    }),
  add: (data: Membership) =>
    Result.gen(async function* () {
      const { snippetId, collectionId, userId } = data;
      const rows = yield* Result.await(
        Result.tryPromise({
          try: () =>
            db.transaction(async (tx) => {
              const pair = await tx
                .select({ snippetId: snippets.id, collectionId: collections.id })
                .from(snippets)
                .innerJoin(collections, eq(collections.userId, snippets.userId))
                .where(
                  and(
                    eq(snippets.userId, userId),
                    eq(snippets.id, snippetId),
                    eq(collections.id, collectionId),
                  ),
                )
                .get();
              if (!pair) return;
              return await tx
                .insert(memberships)
                .values(data)
                .onConflictDoNothing()
                .returning()
                .all();
            }),
          catch: (cause) => new snippetCollectionErrors.Persistence({ operation: 'create', cause }),
        }),
      );
      if (!rows) return yield* new snippetCollectionErrors.NotFound({ snippetId, collectionId });
      return Result.ok(rows);
    }),
  remove: ({ snippetId, collectionId, userId }: Membership) =>
    Result.tryPromise({
      try: () =>
        db
          .delete(memberships)
          .where(
            and(
              eq(memberships.snippetId, snippetId),
              eq(memberships.collectionId, collectionId),
              eq(memberships.userId, userId),
            ),
          )
          .returning(),
      catch: (cause) => new snippetCollectionErrors.Persistence({ operation: 'delete', cause }),
    }),
} as const;
