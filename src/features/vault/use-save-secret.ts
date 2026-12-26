import { useNavigate } from '@tanstack/react-router';

import type { SnippetValues } from '#/features/snippets/schemas/snippet.schema';

import { addSnippet } from '#/features/dashboard/lib/library-changes';
import { useLibraryState } from '#/features/dashboard/library-provider';
import { snippetFormSchema } from '#/features/snippets/schemas/snippet.schema';

import { encryptSecret } from './crypto';
import { writeSecret } from './server/vault.functions';
import { useVault } from './vault-provider';

export function useSaveSecret() {
  const [{ user }, setLibrary] = useLibraryState();
  const { session } = useVault();
  const navigate = useNavigate();
  // Only ciphertext crosses the server boundary. Avoid retaining form values in mutation caches.
  return async (values: SnippetValues, existing?: string) => {
    if (!user || !session) throw new Error('Vault locked');
    const { collectionIds, ...fields } = snippetFormSchema.parse(values);
    const id = existing ?? crypto.randomUUID();
    const payload = await encryptSecret(session.key, user.id, id, JSON.stringify(fields));
    const row = await writeSecret({
      data: {
        id,
        userId: user.id,
        payload,
        collectionIds,
        editing: !!existing,
        revision: session.revision,
      },
    });
    setLibrary((old) => addSnippet(old, row, collectionIds));
    await navigate({ to: '/', replace: true });
  };
}
