import type { SelectFieldConfig } from '#/lib/form/types.ts';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx';

import { FieldShell, joinClassNames, useFieldState } from './field-shell.tsx';

export type SelectFieldProps = SelectFieldConfig;

export function SelectField({
  label,
  description,
  options,
  placeholder,
  className,
  controlClassName,
  disabled,
  required,
}: SelectFieldProps) {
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
      <Select
        value={field.state.value}
        onValueChange={(value) => field.handleChange(value)}
        disabled={disabled}
        required={required}
      >
        <SelectTrigger
          id={field.name}
          name={field.name}
          className={joinClassNames(controlClassName)}
          aria-invalid={invalid}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldShell>
  );
}
