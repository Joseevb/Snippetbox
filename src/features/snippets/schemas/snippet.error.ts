import { TaggedError } from 'better-result';

export const snippetErrors = {
  NotFound: class extends TaggedError('SnippetNotFound')<{
    snippetId: string;
  }> {},

  Persistence: class extends TaggedError('SnippetPersistenceError')<{
    operation: 'select' | 'create' | 'update' | 'delete';
    cause: unknown;
  }> {},
} as const;

export type SnippetError = InstanceType<(typeof snippetErrors)[keyof typeof snippetErrors]>;
