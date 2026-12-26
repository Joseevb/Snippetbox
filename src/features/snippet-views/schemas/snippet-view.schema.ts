import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import * as z from 'zod';

import { snippetViews } from '#/db/schema.ts';

export const snippetViewSelectSchema = createSelectSchema(snippetViews);
export const snippetViewInsertSchema = createInsertSchema(snippetViews, {
  snippetId: z.uuid(),
}).pick({ snippetId: true });

export type SnippetView = z.infer<typeof snippetViewSelectSchema>;
export type InsertSnippetView = z.infer<typeof snippetViewInsertSchema>;
