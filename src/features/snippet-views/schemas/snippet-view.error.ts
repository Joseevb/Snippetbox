import { TaggedError } from 'better-result';

export const snippetViewErrors = {
  NotFound: class extends TaggedError('SnippetViewNotFound')<{
    snippetId: string;
  }> {},

  Persistence: class extends TaggedError('SnippetViewPersistenceError')<{
    operation: 'select' | 'create' | 'delete';
    cause: unknown;
  }> {},
} as const;

export type SnippetViewError = InstanceType<
  (typeof snippetViewErrors)[keyof typeof snippetViewErrors]
>;
