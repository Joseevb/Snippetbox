import { mutationOptions, useMutation } from '@tanstack/react-query';

import { useLibraryState } from '#/features/dashboard/library-provider';

import {
  addSnippetToCollection,
  removeSnippetFromCollection,
} from '../server/snippet-collections.functions';

interface Change {
  collectionId: string;
  checked: boolean;
}

export function useMembership(snippetId: string) {
  const [{ user, memberships, collections }, setLibrary] = useLibraryState();
  const selected = new Set(
    memberships.filter((m) => m.snippetId === snippetId).map((m) => m.collectionId),
  );
  const mutation = useMutation(
    mutationOptions({
      mutationFn: async ({ collectionId, checked }: Change) => {
        if (!user) return;
        const update = checked ? addSnippetToCollection : removeSnippetFromCollection;
        await update({ data: { snippetId, collectionId } });
      },
      onSuccess: (_, { collectionId, checked }) =>
        setLibrary((old) => ({
          ...old,
          memberships: checked
            ? [...old.memberships, { collectionId, snippetId }]
            : old.memberships.filter(
                (m) => m.collectionId !== collectionId || m.snippetId !== snippetId,
              ),
        })),
    }),
  );
  return { collections, selected, mutation };
}
