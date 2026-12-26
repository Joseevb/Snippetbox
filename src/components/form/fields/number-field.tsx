import type { ComponentProps } from 'react';

import type { NumberFieldConfig } from '#/lib/form/types.ts';

import { Input } from '#/components/ui/input.tsx';

import { FieldShell, joinClassNames, useFieldState } from './field-shell.tsx';

export type NumberFieldProps = Omit<
  ComponentProps<typeof Input>,
  'id' | 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'aria-invalid' | 'type'
> &
  NumberFieldConfig;

export function NumberField({
  label,
  description,
  className,
  controlClassName,
  min,
  max,
  step,
  ...props
}: NumberFieldProps) {
  const { field, errors, invalid } = useFieldState<number>();
  return (
    <FieldShell
      name={field.name}
      label={label}
      description={description}
      className={className}
      invalid={invalid}
      errors={errors}
    >
      <Input
        {...props}
        className={joinClassNames(controlClassName)}
        id={field.name}
        name={field.name}
        type="number"
        min={min}
        max={max}
        step={step}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) =>
          field.handleChange(event.target.value === '' ? 0 : Number(event.target.value))
        }
        aria-invalid={invalid}
      />
    </FieldShell>
  );
}
