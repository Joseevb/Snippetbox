import { Result } from 'better-result';

import { FormRenderer } from '#/components/form/form-renderer';
import { FieldGroup } from '#/components/ui/field';
import { useLibraryState } from '#/features/dashboard/library-provider';
import { useVault } from '#/features/vault/vault-provider';
import { defineFormConfig } from '#/lib/form/define-form-config';
import { useAppForm } from '#/lib/form/form-hook';
import { setSubmitError } from '#/lib/form/set-submit-error';

import type { CollectionValues } from '../schemas/collection.schema';

import { useCreateCollection } from '../hooks/use-create-collection';
import { collectionFormSchema } from '../schemas/collection.schema';

export function CollectionForm({ onCreated }: Readonly<{ onCreated: (id: string) => void }>) {
  const [{ snippets, collections }] = useLibraryState();
  const mutation = useCreateCollection();
  const { contents } = useVault();
  const defaultValues: CollectionValues = { title: '', snippetIds: [] };
  const config = defineFormConfig<CollectionValues>()({
    title: {
      type: 'text',
      label: 'Collection name',
      placeholder: 'e.g. API helpers',
      maxLength: 200,
    },
    snippetIds: {
      type: 'combobox-multiple',
      label: 'Snippets',
      placeholder: 'Search snippets to add…',
      emptyMessage: 'No matching snippets',
      options: snippets.map((s) => ({ label: contents[s.id]?.title ?? s.title, value: s.id })),
    },
  });
  const form = useAppForm({
    defaultValues,
    validators: {
      onSubmit: collectionFormSchema.refine(
        (data) => !collections.some((c) => c.title === data.title),
        { message: 'This collection already exists', path: ['title'] },
      ),
    },
    onSubmit: async ({ value, formApi }) => {
      const result = await Result.tryPromise(() => mutation.mutateAsync(value));
      if (result.isErr())
        setSubmitError(formApi, 'Could not create collection. Check the name and try again.');
      else onCreated(result.value.id);
    },
  });
  return (
    <form.AppForm>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          form.handleSubmit();
        }}
      >
        <FieldGroup>
          <FormRenderer form={form} config={config} />
          <form.FormErrors className="text-sm text-red-300" />
          <form.SubmitButton className="bg-mint text-editor hover:bg-mint/90">
            Create collection
          </form.SubmitButton>
        </FieldGroup>
      </form>
    </form.AppForm>
  );
}
