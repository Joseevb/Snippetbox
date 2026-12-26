import { Result } from 'better-result';
import { and, desc, eq } from 'drizzle-orm';

import { db } from '#/db/index.ts';
import { snippetViews, snippets } from '#/db/schema.ts';

import { snippetViewErrors } from '../schemas/snippet-view.error';

type View = Omit<typeof snippetViews.$inferInsert, 'viewedAt'>;

export const snippetViewsRepository = {
  findAllByUserId: (userId: string) =>
    Result.tryPromise({
      try: () =>
        db
          .select({ snippet: snippets, viewedAt: snippetViews.viewedAt })
          .from(snippetViews)
          .innerJoin(
            snippets,
            and(eq(snippets.id, snippetViews.snippetId), eq(snippets.userId, snippetViews.userId)),
          )
          .where(eq(snippetViews.userId, userId))
          .orderBy(desc(snippetViews.viewedAt)),
      catch: (cause) => new snippetViewErrors.Persistence({ operation: 'select', cause }),
    }),
  record: ({ snippetId, userId }: View) =>
    Result.gen(async function* () {
      const view = yield* Result.await(
        Result.tryPromise({
          try: () =>
            db.transaction(async (tx) => {
              const snippet = await tx
                .select({ id: snippets.id })
                .from(snippets)
                .where(and(eq(snippets.id, snippetId), eq(snippets.userId, userId)))
                .get();
              if (!snippet) return;
              const viewedAt = new Date();
              return tx
                .insert(snippetViews)
                .values({ snippetId, userId, viewedAt })
                .onConflictDoUpdate({
                  target: [snippetViews.userId, snippetViews.snippetId],
                  set: { viewedAt },
                })
                .returning()
                .get();
            }),
          catch: (cause) => new snippetViewErrors.Persistence({ operation: 'create', cause }),
        }),
      );
      if (!view) return yield* new snippetViewErrors.NotFound({ snippetId });
      return Result.ok(view);
    }),
  remove: ({ snippetId, userId }: View) =>
    Result.tryPromise({
      try: () =>
        db
          .delete(snippetViews)
          .where(and(eq(snippetViews.snippetId, snippetId), eq(snippetViews.userId, userId)))
          .returning(),
      catch: (cause) => new snippetViewErrors.Persistence({ operation: 'delete', cause }),
    }),
} as const;
