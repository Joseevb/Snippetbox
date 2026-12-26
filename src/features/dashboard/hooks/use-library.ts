import { Result } from 'better-result';
import { useState } from 'react';

import type { Snippet } from '#/features/snippets/schemas/snippet.schema';

import { recordSnippetView } from '#/features/snippet-views/server/snippet-views.functions';
import { updateSnippet } from '#/features/snippets/server/snippets.functions';

import { useLibraryState } from '../library-provider';

export function useLibrary() {
  const [{ user, snippets, recent }, setLibrary] = useLibraryState();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function view(id: string) {
    setLibrary((old) => ({ ...old, recent: [id, ...old.recent.filter((value) => value !== id)] }));
    if (!user) return;
    const result = await Result.tryPromise(() => recordSnippetView({ data: { snippetId: id } }));
    if (result.isErr()) setError('Could not save your viewing history.');
  }
  async function favorite(snippet: Snippet) {
    const value = !snippet.favorite;
    setBusy(true);
    const result = user
      ? await Result.tryPromise(() =>
          updateSnippet({ data: { snippetId: snippet.id, data: { favorite: value } } }),
        )
      : Result.ok({ ...snippet, favorite: value });
    setBusy(false);
    if (result.isErr() || !result.value) {
      setError('Could not update favorite. Please retry.');
      return;
    }
    const saved = result.value;
    setLibrary((old) => ({
      ...old,
      snippets: old.snippets.map((s) => (s.id === snippet.id ? saved : s)),
    }));
  }
  return { snippets, recent, busy, error, dismiss: () => setError(''), view, favorite };
}
