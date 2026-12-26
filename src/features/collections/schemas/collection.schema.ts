import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-orm/zod';
import * as z from 'zod';

import { collections } from '#/db/schema.ts';

const titleSchema = (schema: z.ZodString) =>
  schema.trim().nonempty('Title is required').max(200, 'Title must be at most 200 characters');

export const collectionSelectSchema = createSelectSchema(collections);
export const collectionInsertSchema = createInsertSchema(collections, { title: titleSchema }).pick({
  title: true,
});
export const collectionUpdateSchema = createUpdateSchema(collections, { title: titleSchema })
  .pick({ title: true })
  .required();

export type Collection = z.infer<typeof collectionSelectSchema>;
export type InsertCollection = z.infer<typeof collectionInsertSchema>;
export type UpdateCollection = z.infer<typeof collectionUpdateSchema>;

export const collectionFormSchema = collectionInsertSchema.extend({
  snippetIds: z.array(z.string()),
});
export type CollectionValues = z.infer<typeof collectionFormSchema>;
