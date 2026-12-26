import type { CustomFieldConfig } from '#/lib/form/types.ts';

import { useFieldContext, useFormContext } from '#/lib/form/form-context.ts';

export type CustomFieldProps = Omit<CustomFieldConfig<unknown, never>, 'type'>;

export function CustomField({ render }: Readonly<CustomFieldProps>) {
  const field = useFieldContext<unknown>();
  const form = useFormContext();
  return (
    <>
      {render({
        name: field.name as never,
        value: field.state.value,
        form: form as never,
        setValue: (value) => field.handleChange(value),
      })}
    </>
  );
}
