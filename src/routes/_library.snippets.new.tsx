import { createFileRoute } from '@tanstack/react-router';
import * as z from 'zod';

import { SnippetEditor } from '#/features/snippets/components/snippet-editor';

export const Route = createFileRoute('/_library/snippets/new')({
  validateSearch: z.object({ collection: z.string().optional() }),
  component: NewSnippet,
});
function NewSnippet() {
  const { collection } = Route.useSearch();
  return <SnippetEditor collection={collection} />;
}
