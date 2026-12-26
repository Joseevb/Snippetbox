import * as z from 'zod';

import { collectionInsertSchema } from '#/features/collections/schemas/collection.schema';
import { snippetInsertSchema, validateContent } from '#/features/snippets/schemas/snippet.schema';

export const importSchema = z.object({
  snippets: z.array(
    snippetInsertSchema
      .strip()
      .extend({
        secret: z.literal(false).optional(),
        id: z.uuid(),
        favorite: z.boolean(),
        description: snippetInsertSchema.shape.description.unwrap(),
      })
      .superRefine(validateContent),
  ),
  collections: z.array(collectionInsertSchema.extend({ id: z.uuid() })),
  memberships: z.array(z.object({ snippetId: z.uuid(), collectionId: z.uuid() })),
});
