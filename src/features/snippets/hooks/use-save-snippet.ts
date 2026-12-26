import { mutationOptions, useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';

import { addSnippet } from '#/features/dashboard/lib/library-changes';
import { useLibraryState } from '#/features/dashboard/library-provider';

import type { Snippet, SnippetValues } from '../schemas/snippet.schema';

import { snippetFormSchema } from '../schemas/snippet.schema';
import { createSnippet, replaceSnippet } from '../server/snippets.functions';

export function useSaveSnippet(snippet?: Snippet) {
  const [{ user }, setLibrary] = useLibraryState();
  const navigate = useNavigate();
  return useMutation(
    mutationOptions({
      mutationFn: async (values: SnippetValues) => {
        const data = snippetFormSchema.parse(values);
        if (user) {
          if (snippet) return replaceSnippet({ data: { snippetId: snippet.id, values: data } });
          const [saved] = await createSnippet({ data });
          if (!saved) throw new Error('Missing snippet');
          return saved;
        }
        const { title, description, language, code, files } = data;
        const updatedAt = new Date();
        return {
          title,
          description,
          language,
          code,
          files,
          updatedAt,
          id: snippet?.id ?? crypto.randomUUID(),
          createdAt: snippet?.createdAt ?? updatedAt,
          secret: false,
          userId: 'guest',
          favorite: snippet?.favorite ?? false,
        };
      },
      onSuccess: async (item, { collectionIds }) => {
        setLibrary((old) => addSnippet(old, item, collectionIds));
        await navigate({ to: '/', replace: Boolean(snippet) });
      },
    }),
  );
}
