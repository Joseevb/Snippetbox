import { TaggedError } from 'better-result';

export const snippetCollectionErrors = {
  NotFound: class extends TaggedError('SnippetCollectionNotFound')<{
    snippetId: string;
    collectionId: string;
  }> {},

  Persistence: class extends TaggedError('SnippetCollectionPersistenceError')<{
    operation: 'select' | 'create' | 'delete';
    cause: unknown;
  }> {},
} as const;

export type SnippetCollectionError = InstanceType<
  (typeof snippetCollectionErrors)[keyof typeof snippetCollectionErrors]
>;
