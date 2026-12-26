import { useSelector } from '@tanstack/react-form';
import { Result } from 'better-result';
import { useState } from 'react';

import type { SnippetValues } from '#/features/snippets/schemas/snippet.schema';

import { FormRenderer } from '#/components/form/form-renderer';
import { Button } from '#/components/ui/button';
import { contentFields } from '#/features/snippets/components/snippet-fields';
import { snippetFormSchema } from '#/features/snippets/schemas/snippet.schema';
import { useAppForm } from '#/lib/form/form-hook';
import { setSubmitError } from '#/lib/form/set-submit-error';

import type { SharedItem } from '../schema';

import { saveShared } from '../server/share.functions';

type Props = { item: SharedItem; token: string; cancel: () => void; saved: () => void };
export function SharedEditor({ item, token, cancel, saved }: Readonly<Props>) {
  const [pending, setPending] = useState(false);
  const { id, revision, ...fields } = item;
  const defaultValues: SnippetValues = {
    ...fields,
    description: fields.description ?? '',
    collectionIds: [],
  };
  const form = useAppForm({
    defaultValues,
    validators: { onSubmit: snippetFormSchema },
    onSubmit: async ({ value, formApi }) => {
      const { title, description, code, language, files } = value;
      const result = await Result.tryPromise(() =>
        saveShared({
          data: { id, token, revision, content: { title, description, code, language, files } },
        }),
      );
      if (result.isErr() || !result.value)
        setSubmitError(
          formApi,
          'Unable to save. The snippet may have changed or your access ended. Copy your edits before reloading.',
        );
      else saved();
    },
  });
  const language = useSelector(form.store, (s) => s.values.language);
  const multiple = useSelector(form.store, (s) => s.values.files.length > 0);
  const config = contentFields({
    language,
    multiple,
    secure: false,
    path: undefined,
    onPending: setPending,
  });
  return (
    <form.AppForm>
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) form.handleSubmit();
        }}
      >
        <FormRenderer form={form} config={config} />
        <form.FormErrors />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={cancel}>
            Cancel
          </Button>
          <form.SubmitButton disabled={pending}>Save changes</form.SubmitButton>
        </div>
      </form>
    </form.AppForm>
  );
}
