import { and, eq } from 'drizzle-orm';

import { db } from '#/db/index';
import { collections, snippets, snippetsToCollections } from '#/db/schema';

type Item = Omit<typeof snippets.$inferSelect, 'secret' | 'userId' | 'createdAt' | 'updatedAt'>;
type Content = {
  snippets: Array<Item>;
  collections: Array<Pick<typeof collections.$inferSelect, 'id' | 'title'>>;
  memberships: Array<Pick<typeof snippetsToCollections.$inferSelect, 'collectionId' | 'snippetId'>>;
};

function contentKey({ title, language, code, description, files }: Item) {
  return JSON.stringify([
    title,
    language,
    code,
    description,
    files.toSorted((a, b) => a.path.localeCompare(b.path)),
  ]);
}

export function copyLibrary(userId: string, data: Content) {
  return db.transaction(async (tx) => {
    const byTitle = new Map(
      (await tx.select().from(collections).where(eq(collections.userId, userId)).all()).map(
        (row) => [row.title, row.id],
      ),
    );
    const byContent = new Map(
      (
        await tx
          .select()
          .from(snippets)
          .where(and(eq(snippets.userId, userId), eq(snippets.secret, false)))
          .all()
      ).map((row) => [contentKey(row), row.id]),
    );
    const folderIds = new Map<string, string>();
    const snippetIds = new Map<string, string>();
    const newCollections: Array<typeof collections.$inferInsert> = [];
    const newSnippets: Array<typeof snippets.$inferInsert> = [];
    for (const { title, id } of data.collections) {
      let target = byTitle.get(title);
      if (!target) {
        target = crypto.randomUUID();
        newCollections.push({ id: target, title, userId });
        byTitle.set(title, target);
      }
      folderIds.set(id, target);
    }
    for (const item of data.snippets) {
      const key = contentKey(item);
      let target = byContent.get(key);
      if (!target) {
        target = crypto.randomUUID();
        newSnippets.push({ ...item, id: target, userId });
        byContent.set(key, target);
      }
      snippetIds.set(item.id, target);
    }
    const links = data.memberships.map((link) => {
      const snippetId = snippetIds.get(link.snippetId);
      const collectionId = folderIds.get(link.collectionId);
      if (!snippetId || !collectionId) throw new Error('Invalid collection membership');
      return { userId, snippetId, collectionId };
    });
    if (newCollections.length) await tx.insert(collections).values(newCollections);
    if (newSnippets.length) await tx.insert(snippets).values(newSnippets);
    if (links.length) await tx.insert(snippetsToCollections).values(links).onConflictDoNothing();
    return { added: newSnippets.length };
  });
}
