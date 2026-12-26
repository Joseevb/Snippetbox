import type { Snippet } from '#/features/snippets/schemas/snippet.schema';

import type { Library } from '../types';

export function addSnippet(
  state: Library,
  snippet: Snippet,
  collectionIds: Array<string>,
): Library {
  return {
    ...state,
    snippets: [snippet, ...state.snippets.filter((item) => item.id !== snippet.id)],
    memberships: [
      ...state.memberships.filter((link) => link.snippetId !== snippet.id),
      ...[...new Set(collectionIds)].map((collectionId) => ({
        snippetId: snippet.id,
        collectionId,
      })),
    ],
  };
}

export function addCollection(
  state: Library,
  collection: Library['collections'][number],
  snippetIds: Array<string>,
): Library {
  return {
    ...state,
    collections: [collection, ...state.collections],
    memberships: [
      ...state.memberships,
      ...snippetIds.map((snippetId) => ({ snippetId, collectionId: collection.id })),
    ],
  };
}

export function removeSnippet(state: Library, id: string): Library {
  return {
    ...state,
    snippets: state.snippets.filter((s) => s.id !== id),
    recent: state.recent.filter((item) => item !== id),
    memberships: state.memberships.filter((m) => m.snippetId !== id),
  };
}
