import type { Snippet } from '#/features/snippets/schemas/snippet.schema';

export interface Library {
  user: { id: string; name: string; image: string | null } | null;
  now: number;
  collections: Array<{ id: string; title: string }>;
  snippets: Array<Snippet>;
  memberships: Array<{ collectionId: string; snippetId: string }>;
  recent: Array<string>;
}
export type Panel = 'collection' | 'activity';
