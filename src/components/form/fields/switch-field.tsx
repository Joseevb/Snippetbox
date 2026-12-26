import type { ComponentProps } from 'react';

import type { SwitchFieldConfig } from '#/lib/form/types.ts';

import { Switch } from '#/components/ui/switch.tsx';

import { FieldShell, joinClassNames, useFieldState } from './field-shell.tsx';

export type SwitchFieldProps = Omit<
  ComponentProps<typeof Switch>,
  | 'id'
  | 'name'
  | 'type'
  | 'checked'
  | 'defaultChecked'
  | 'onCheckedChange'
  | 'onBlur'
  | 'aria-invalid'
> &
  Omit<SwitchFieldConfig, 'type'> & { type?: 'switch' };

export function SwitchField({
  label,
  description,
  className,
  controlClassName,
  type: _type,
  ...props
}: SwitchFieldProps) {
  const { field, errors, invalid } = useFieldState<boolean>();
  return (
    <FieldShell
      name={field.name}
      label={label}
      description={description}
      className={className}
      invalid={invalid}
      errors={errors}
      orientation="horizontal"
    >
      <Switch
        {...props}
        className={joinClassNames(controlClassName)}
        id={field.name}
        name={field.name}
        checked={field.state.value}
        onCheckedChange={field.handleChange}
        onBlur={field.handleBlur}
        aria-invalid={invalid}
      />
    </FieldShell>
  );
}
