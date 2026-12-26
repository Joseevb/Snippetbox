import { TaggedError } from 'better-result';

export const collectionErrors = {
  NotFound: class extends TaggedError('CollectionNotFound')<{
    collectionId: string;
  }> {},

  Persistence: class extends TaggedError('CollectionPersistenceError')<{
    operation: 'select' | 'create' | 'update' | 'delete';
    cause: unknown;
  }> {},
} as const;

export type CollectionError = InstanceType<
  (typeof collectionErrors)[keyof typeof collectionErrors]
>;
