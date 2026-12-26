import { getUserCollections } from '#/features/collections/server/collections.functions';
import { getUserMemberships } from '#/features/snippet-collections/server/snippet-collections.functions';
import { getUserSnippetViews } from '#/features/snippet-views/server/snippet-views.functions';
import { getUserSnippets } from '#/features/snippets/server/snippets.functions';
import { getServerSession } from '#/lib/auth.functions';

import type { Library } from '../types';

import { emptyLibrary } from './browser-library';

export async function loadLibrary(): Promise<Library> {
  const session = await getServerSession();
  const now = Date.now();
  if (!session) return emptyLibrary(now);
  const [snippets, collections, views, memberships] = await Promise.all([
    getUserSnippets(),
    getUserCollections(),
    getUserSnippetViews(),
    getUserMemberships(),
  ]);
  return {
    now,
    user: { id: session.user.id, name: session.user.name, image: session.user.image },
    snippets,
    collections,
    memberships,
    recent: views.map(({ snippet }) => snippet.id),
  };
}
