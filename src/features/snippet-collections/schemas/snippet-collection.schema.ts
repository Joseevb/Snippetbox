import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import * as z from 'zod';

import { snippetsToCollections } from '#/db/schema.ts';

export const snippetCollectionSelectSchema = createSelectSchema(snippetsToCollections);
export const snippetCollectionInsertSchema = createInsertSchema(snippetsToCollections, {
  snippetId: z.uuid(),
  collectionId: z.uuid(),
}).pick({ snippetId: true, collectionId: true });

export type SnippetCollection = z.infer<typeof snippetCollectionSelectSchema>;
export type InsertSnippetCollection = z.infer<typeof snippetCollectionInsertSchema>;
