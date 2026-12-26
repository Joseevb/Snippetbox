import type { ComponentProps } from 'react';

import { useId } from 'react';

import type {
  FieldProps,
  InputFieldConfig,
  InputShorthandConfig,
  TextInputType,
} from '#/lib/form/types.ts';

import { Input } from '#/components/ui/input.tsx';

import { FieldShell, joinClassNames, useFieldState } from './field-shell.tsx';

export type TextFieldProps = Omit<
  ComponentProps<typeof Input>,
  'id' | 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'aria-invalid' | 'type'
> &
  FieldProps & {
    type?: TextInputType | 'input';
    inputType?: TextInputType;
  };

export function TextField({
  label,
  description,
  className,
  controlClassName,
  type,
  inputType,
  ...props
}: TextFieldProps) {
  const { field, errors, invalid } = useFieldState<string>();
  const inputId = useId();
  const inputTypeValue = inputType ?? (type === 'input' ? 'text' : (type ?? 'text'));
  return (
    <FieldShell
      name={inputId}
      label={label}
      description={description}
      className={className}
      invalid={invalid}
      errors={errors}
    >
      <Input
        {...props}
        className={joinClassNames(controlClassName)}
        id={inputId}
        name={field.name}
        type={inputTypeValue}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={invalid}
      />
    </FieldShell>
  );
}

export type TextFieldConfig = InputFieldConfig | InputShorthandConfig;
