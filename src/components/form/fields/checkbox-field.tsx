import type { ComponentProps } from 'react';

import type { FieldProps } from '#/lib/form/types.ts';

import { Checkbox } from '#/components/ui/checkbox.tsx';
import { Field, FieldDescription, FieldError, FieldLabel } from '#/components/ui/field.tsx';

import { joinClassNames, useFieldState } from './field-shell.tsx';

export type CheckboxFieldProps = Omit<
  ComponentProps<typeof Checkbox>,
  | 'id'
  | 'name'
  | 'type'
  | 'checked'
  | 'defaultChecked'
  | 'onCheckedChange'
  | 'onBlur'
  | 'aria-invalid'
  | 'className'
> &
  FieldProps & { type?: 'checkbox' };

export function CheckboxField({
  label,
  description,
  className,
  controlClassName,
  orientation,
  type: _type,
  ...props
}: CheckboxFieldProps) {
  const { field, errors, invalid } = useFieldState<boolean>();
  return (
    <Field
      data-invalid={invalid}
      orientation={orientation ?? 'horizontal'}
      className={joinClassNames(className)}
    >
      <Checkbox
        {...props}
        className={joinClassNames(controlClassName)}
        id={field.name}
        name={field.name}
        checked={field.state.value}
        onCheckedChange={(checked) => field.handleChange(checked === true)}
        onBlur={field.handleBlur}
        aria-invalid={invalid}
      />
      {(label || description) && (
        <div className="grid gap-1">
          {label && <FieldLabel htmlFor={field.name}>{label}</FieldLabel>}
          {description && <FieldDescription>{description}</FieldDescription>}
        </div>
      )}
      {invalid && <FieldError errors={errors} />}
    </Field>
  );
}
