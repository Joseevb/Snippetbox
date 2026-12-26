import { FieldShell, useFieldState } from '#/components/form/fields/field-shell';

import { CodeEditor } from './code-editor';

export function CodeField({ language }: Readonly<{ language: string }>) {
  const { field, errors, invalid } = useFieldState<string>();
  return (
    <FieldShell name={field.name} label="Code" errors={errors} invalid={invalid}>
      <CodeEditor
        id={field.name}
        code={field.state.value}
        language={language}
        invalid={invalid}
        onChange={field.handleChange}
        onBlur={field.handleBlur}
      />
    </FieldShell>
  );
}
