import { mutationOptions, useMutation } from '@tanstack/react-query';

import { addCollection } from '#/features/dashboard/lib/library-changes';
import { useLibraryState } from '#/features/dashboard/library-provider';

import type { CollectionValues } from '../schemas/collection.schema';

import { collectionFormSchema } from '../schemas/collection.schema';
import { createCollection } from '../server/collections.functions';

export function useCreateCollection(onCreated: (id: string) => void) {
  const [{ user }, setLibrary] = useLibraryState();
  return useMutation(
    mutationOptions({
      mutationFn: async (values: CollectionValues) => {
        const data = collectionFormSchema.parse(values);
        const item = user
          ? (await createCollection({ data }))[0]
          : { id: crypto.randomUUID(), title: data.title };
        if (!item) throw new Error('Missing collection');
        return item;
      },
      onSuccess: (item, { snippetIds }) => {
        setLibrary((old) => addCollection(old, item, snippetIds));
        onCreated(item.id);
      },
    }),
  );
}
