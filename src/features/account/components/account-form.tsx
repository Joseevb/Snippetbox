import type { z } from 'zod';

import { useState } from 'react';

import { FormRenderer } from '#/components/form/form-renderer';
import { authResult } from '#/lib/auth-result';
import { useAppForm } from '#/lib/form/form-hook';
import { setSubmitError } from '#/lib/form/set-submit-error';

type Props<T extends Record<string, string>> = {
  defaultValues: T;
  schema: z.ZodType<T, T>;
  config: Record<string, unknown>;
  label: string;
  success: string;
  resetOnSuccess?: boolean;
  save: (values: T) => Promise<{ error: { message?: string | undefined } | null }>;
};

export function AccountForm<T extends Record<string, string>>({
  defaultValues,
  schema,
  config,
  label,
  success,
  save,
  resetOnSuccess,
}: Readonly<Props<T>>) {
  const [saved, setSaved] = useState(false);
  const form = useAppForm({
    defaultValues,
    validators: { onSubmit: schema },
    onSubmit: async ({ value, formApi }) => {
      setSaved(false);
      const result = await authResult(() => save(schema.parse(value)));
      if (result.isErr()) {
        setSubmitError(formApi, result.error);
        return;
      }
      if (resetOnSuccess) formApi.reset();
      setSaved(true);
    },
  });
  return (
    <form.AppForm>
      <form
        className="grid gap-4"
        onChange={() => {
          setSaved(false);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          form.handleSubmit();
        }}
      >
        <FormRenderer form={form} config={config} />
        <div className="flex flex-wrap items-center gap-3">
          <form.SubmitButton className="bg-mint text-editor hover:bg-mint/90">
            {label}
          </form.SubmitButton>
          <form.FormErrors className="text-sm text-destructive" />
          {saved && (
            <span role="status" className="text-sm text-mint">
              {success}
            </span>
          )}
        </div>
      </form>
    </form.AppForm>
  );
}
