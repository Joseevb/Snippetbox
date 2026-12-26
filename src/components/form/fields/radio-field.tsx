import type { RadioFieldConfig } from '#/lib/form/types.ts';

import { Field, FieldDescription, FieldError, FieldLabel } from '#/components/ui/field.tsx';
import { RadioGroup, RadioGroupItem } from '#/components/ui/radio-group.tsx';

import { joinClassNames, useFieldState } from './field-shell.tsx';

export type RadioFieldProps = RadioFieldConfig;

export function RadioField({
  label,
  description,
  options,
  className,
  controlClassName,
  disabled,
  orientation,
}: RadioFieldProps) {
  const { field, errors, invalid } = useFieldState<string>();
  return (
    <Field
      data-invalid={invalid}
      orientation={orientation ?? 'vertical'}
      className={joinClassNames(className)}
    >
      {label && <FieldLabel>{label}</FieldLabel>}
      {description && <FieldDescription>{description}</FieldDescription>}
      <RadioGroup
        value={field.state.value}
        onValueChange={field.handleChange}
        onBlur={field.handleBlur}
        disabled={disabled}
        aria-invalid={invalid}
        className={joinClassNames(controlClassName)}
      >
        {options.map((option) => (
          <label
            key={option.value}
            htmlFor={`${field.name}-${option.value}`}
            className="flex items-center gap-2"
          >
            <RadioGroupItem
              id={`${field.name}-${option.value}`}
              value={option.value}
              disabled={option.disabled}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </RadioGroup>
      {invalid && <FieldError errors={errors} />}
    </Field>
  );
}
