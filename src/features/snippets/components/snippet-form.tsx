import { useSelector } from '@tanstack/react-form';
import { Link } from '@tanstack/react-router';
import { Result } from 'better-result';
import { useState } from 'react';

import { FormRenderer } from '#/components/form/form-renderer';
import { Button } from '#/components/ui/button';
import { FieldGroup } from '#/components/ui/field';
import { CollectionForm } from '#/features/collections/components/collection-form';
import { DashboardDialog } from '#/features/dashboard/components/dashboard-dialog';
import { useLibraryState } from '#/features/dashboard/library-provider';
import { useSaveSecret } from '#/features/vault/use-save-secret';
import { useAppForm } from '#/lib/form/form-hook';
import { setSubmitError } from '#/lib/form/set-submit-error';

import type { Snippet, SnippetValues } from '../schemas/snippet.schema';

import { useSaveSnippet } from '../hooks/use-save-snippet';
import { snippetFormSchema } from '../schemas/snippet.schema';
import { snippetFields } from './snippet-fields';

const defaultValues: SnippetValues = {
  title: '',
  description: '',
  code: '',
  files: [],
  language: 'typescript',
  collectionIds: [],
};

export type EditorProps = {
  collection?: string | undefined;
  snippet?: Snippet;
  path?: string | undefined;
};
export function SnippetForm({
  collection,
  snippet,
  path,
  secure = false,
}: Readonly<EditorProps & { secure?: boolean }>) {
  const [{ collections, user, memberships }] = useLibraryState();
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState(false);
  const saveSecret = useSaveSecret();
  const mutation = useSaveSnippet(secure ? undefined : snippet);
  const [initial] = useState<SnippetValues>(() => {
    if (snippet)
      return {
        title: snippet.title,
        description: snippet.description ?? '',
        code: snippet.code,
        files: snippet.files,
        language: snippet.language,
        collectionIds: memberships
          .filter((link) => link.snippetId === snippet.id)
          .map((link) => link.collectionId),
      };
    return collection && collections.some((c) => c.id === collection)
      ? { ...defaultValues, collectionIds: [collection] }
      : defaultValues;
  });
  const form = useAppForm({
    defaultValues: initial,
    validators: { onSubmit: snippetFormSchema },
    onSubmit: async ({ value, formApi }) => {
      const result =
        secure || snippet?.secret
          ? await Result.tryPromise(() => saveSecret(value, snippet?.id))
          : await Result.tryPromise(() => mutation.mutateAsync(value));
      if (result.isOk() && result.value === false)
        setSubmitError(
          formApi,
          'The encoded secret is too large. Reduce the file contents or split the tree into smaller snippets.',
        );
      if (result.isErr())
        setSubmitError(
          formApi,
          secure
            ? 'Could not save secret. If vault credentials changed, lock and unlock again. Locking discards unsaved edits.'
            : 'Could not save snippet. Check your collections and retry.',
        );
    },
  });
  const language = useSelector(form.store, (state) => state.values.language);
  const multiple = useSelector(form.store, (state) => state.values.files.length > 0);
  const config = snippetFields({
    secure,
    multiple,
    path,
    onPending: setPending,
    collections,
    language,
    onCreateCollection: () => setCreating(true),
  });

  return (
    <>
      <form.AppForm>
        <form
          autoComplete="off"
          spellCheck={false}
          onSubmit={(event) => {
            event.preventDefault();
            if (!pending) form.handleSubmit();
          }}
        >
          <FieldGroup className="gap-5">
            <FormRenderer form={form} config={config} className="gap-5" />
            <form.FormErrors className="text-sm text-red-300" />
            <div className="flex flex-wrap items-center justify-end gap-3">
              {!user && <p className="mr-auto text-sm text-subtle">Saved in this browser only.</p>}
              <Button variant="ghost" asChild>
                <Link to="/">Cancel</Link>
              </Button>
              <form.SubmitButton
                disabled={pending || mutation.isPending}
                className="bg-mint text-editor hover:bg-mint/90"
              >
                {snippet ? 'Save changes' : 'Save snippet'}
              </form.SubmitButton>
            </div>
          </FieldGroup>
        </form>
      </form.AppForm>

      <DashboardDialog panel={creating ? 'collection' : null} onClose={() => setCreating(false)}>
        <CollectionForm
          onCreated={(id) => {
            form.pushFieldValue('collectionIds', id);
            setCreating(false);
          }}
        />
      </DashboardDialog>
    </>
  );
}
