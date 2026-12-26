import { expect, it } from 'vite-plus/test';

import { snippetCollectionInsertSchema } from '#/features/snippet-collections/schemas/snippet-collection.schema';
import { snippetViewInsertSchema } from '#/features/snippet-views/schemas/snippet-view.schema';

import { collectionInsertSchema, collectionUpdateSchema } from './collection.schema';

it('validates collection titles on create and update', () => {
  for (const schema of [collectionInsertSchema, collectionUpdateSchema]) {
    expect(schema.parse({ title: '  Work ', userId: 'other' })).toEqual({ title: 'Work' });
    for (const title of [undefined, '   ', 'x'.repeat(201)])
      expect(schema.safeParse({ title }).success).toBe(false);
  }
});
it('only accepts resource IDs from membership and history inputs', () => {
  const snippetId = crypto.randomUUID();
  const collectionId = crypto.randomUUID();
  const input = {
    snippetId,
    collectionId,
    userId: 'other',
    viewedAt: new Date(),
    createdAt: new Date(),
  };
  expect(snippetCollectionInsertSchema.parse(input)).toEqual({ snippetId, collectionId });
  expect(snippetViewInsertSchema.parse(input)).toEqual({ snippetId });
  expect(snippetCollectionInsertSchema.safeParse({ snippetId, collectionId: 'bad' }).success).toBe(
    false,
  );
  expect(snippetViewInsertSchema.safeParse({ snippetId: 'bad' }).success).toBe(false);
});
