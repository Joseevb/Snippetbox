import { expect, it } from 'vite-plus/test';

import { importSchema } from '#/features/account/schemas/import.schema';

import { emptyLibrary, readLibrary, serializeLibrary } from './browser-library';

const now = Date.now();
const snippetId = crypto.randomUUID();
const collectionId = crypto.randomUUID();
const library = {
  ...emptyLibrary(now),
  snippets: [
    {
      id: snippetId,
      userId: 'guest',
      title: 'Example',
      description: null,
      code: '1 + 1',
      secret: false,
      files: [],
      language: 'javascript',
      favorite: true,
      createdAt: new Date(now),
      updatedAt: new Date(now),
    },
  ],
  collections: [{ id: collectionId, title: 'Math' }],
  memberships: [{ snippetId, collectionId }],
  recent: [snippetId],
};

it('starts empty and restores dates, favorites, membership and history', () => {
  expect(readLibrary(null).snippets).toEqual([]);
  const restored = readLibrary(serializeLibrary(library));
  expect({ ...restored, now }).toEqual(library);
});
it('rejects damaged storage and keeps account data out of guest storage', () => {
  expect(() => readLibrary('invalid')).toThrow();
  expect(() => readLibrary(JSON.stringify({ ...library, snippets: [{}] }))).toThrow();
  expect(() =>
    serializeLibrary({ ...library, user: { id: 'account', name: 'User', image: null } }),
  ).toThrow();
});
it('strips local history, ownership and timestamps from imports', () => {
  const data = importSchema.parse(library);
  expect(data).not.toHaveProperty('recent');
  expect(data.snippets[0]).toEqual({
    id: snippetId,
    title: 'Example',
    description: null,
    code: '1 + 1',
    secret: false,
    files: [],
    language: 'javascript',
    favorite: true,
  });
  expect(data.memberships).toEqual(library.memberships);
});

it('loads pre-folder guest libraries as single snippets', () => {
  const legacy = JSON.parse(serializeLibrary(library));
  delete legacy.snippets[0].files;
  const [snippet] = readLibrary(JSON.stringify(legacy)).snippets;
  expect(snippet?.files).toEqual([]);
  expect(snippet?.code).toBe('1 + 1');
});

it('rejects secret records in guest storage and account imports', () => {
  const forged = { ...library, snippets: library.snippets.map((s) => ({ ...s, secret: true })) };
  expect(() => serializeLibrary(forged)).toThrow();
  expect(() => readLibrary(JSON.stringify(forged))).toThrow();
  expect(importSchema.safeParse(forged).success).toBe(false);
});
