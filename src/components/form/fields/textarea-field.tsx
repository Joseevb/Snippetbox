import type { ComponentProps } from 'react';

import type { TextareaFieldConfig } from '#/lib/form/types.ts';

import { Textarea } from '#/components/ui/textarea.tsx';

import { FieldShell, joinClassNames, useFieldState } from './field-shell.tsx';

export type TextareaFieldProps = Omit<
  ComponentProps<typeof Textarea>,
  'id' | 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'aria-invalid'
> &
  Omit<TextareaFieldConfig, 'type'> & { type?: 'textarea' };

export function TextareaField({
  label,
  description,
  className,
  controlClassName,
  maxLength,
  type: _type,
  ...props
}: TextareaFieldProps) {
  const { field, errors, invalid } = useFieldState<string>();
  return (
    <FieldShell
      name={field.name}
      label={label}
      description={description}
      className={className}
      invalid={invalid}
      errors={errors}
    >
      <Textarea
        {...props}
        className={joinClassNames(controlClassName)}
        id={field.name}
        name={field.name}
        maxLength={maxLength}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={invalid}
      />
    </FieldShell>
  );
}
