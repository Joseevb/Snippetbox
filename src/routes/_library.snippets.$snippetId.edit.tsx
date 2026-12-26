import { Link, createFileRoute } from '@tanstack/react-router';
import * as z from 'zod';

import { useLibraryState } from '#/features/dashboard/library-provider';
import { SnippetEditor } from '#/features/snippets/components/snippet-editor';

export const Route = createFileRoute('/_library/snippets/$snippetId/edit')({
  validateSearch: z.object({ path: z.string().optional() }),
  component: EditSnippet,
});
function EditSnippet() {
  const { snippetId } = Route.useParams();
  const { path } = Route.useSearch();
  const [{ snippets }] = useLibraryState();
  const snippet = snippets.find((item) => item.id === snippetId);
  if (!snippet)
    return (
      <main className="flex-1 bg-toolbar p-8 text-ink">
        <p>Snippet unavailable in this library.</p>
        <Link className="text-mint" to="/">
          Back to library
        </Link>
      </main>
    );
  return <SnippetEditor key={snippetId} snippet={snippet} path={path} />;
}
