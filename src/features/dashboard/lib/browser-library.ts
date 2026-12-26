import * as z from 'zod';

import { snippetSelectSchema } from '#/features/snippets/schemas/snippet.schema';

import type { Library } from '../types';

export const storageKey = 'snippetbox.library.v1';
export const browserContentSchema = z.object({
  snippets: z.array(
    snippetSelectSchema.extend({
      id: z.uuid(),
      secret: z.literal(false).default(false),
      userId: z.literal('guest'),
      createdAt: z.coerce.date(),
      updatedAt: z.coerce.date(),
    }),
  ),
  collections: z.array(z.object({ id: z.uuid(), title: z.string() })),
  memberships: z.array(z.object({ collectionId: z.uuid(), snippetId: z.uuid() })),
  recent: z.array(z.uuid()),
});

export function emptyLibrary(now: number): Library {
  return { now, user: null, snippets: [], collections: [], memberships: [], recent: [] };
}

export function readLibrary(raw: string | null): Library {
  if (raw === null) return emptyLibrary(Date.now());
  return { ...browserContentSchema.parse(JSON.parse(raw)), now: Date.now(), user: null };
}

export function serializeLibrary(library: Library) {
  if (library.user || library.snippets.some((s) => s.secret))
    throw new Error('Account data cannot be saved to the guest library.');
  const { snippets, collections, memberships, recent } = library;
  return JSON.stringify({ snippets, collections, memberships, recent });
}
