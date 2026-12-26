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
  return db.transaction((tx) => {
    const byTitle = new Map(
      tx
        .select()
        .from(collections)
        .where(eq(collections.userId, userId))
        .all()
        .map((row) => [row.title, row.id]),
    );
    const byContent = new Map(
      tx
        .select()
        .from(snippets)
        .where(and(eq(snippets.userId, userId), eq(snippets.secret, false)))
        .all()
        .map((row) => [contentKey(row), row.id]),
    );
    const folderIds = new Map<string, string>();
    const snippetIds = new Map<string, string>();
    let added = 0;
    for (const { title, id } of data.collections) {
      let target = byTitle.get(title);
      if (!target) {
        target = crypto.randomUUID();
        tx.insert(collections).values({ id: target, title, userId }).run();
        byTitle.set(title, target);
      }
      folderIds.set(id, target);
    }
    for (const item of data.snippets) {
      const key = contentKey(item);
      let target = byContent.get(key);
      if (!target) {
        target = crypto.randomUUID();
        tx.insert(snippets)
          .values({ ...item, id: target, userId })
          .run();
        byContent.set(key, target);
        added++;
      }
      snippetIds.set(item.id, target);
    }
    for (const link of data.memberships) {
      const snippetId = snippetIds.get(link.snippetId);
      const collectionId = folderIds.get(link.collectionId);
      if (!snippetId || !collectionId) throw new Error('Invalid collection membership');
      tx.insert(snippetsToCollections)
        .values({ userId, snippetId, collectionId })
        .onConflictDoNothing()
        .run();
    }
    return { added };
  });
}
