import type { ComponentProps } from 'react';

import type { SliderFieldConfig } from '#/lib/form/types.ts';

import { Slider } from '#/components/ui/slider.tsx';

import { FieldShell, joinClassNames, useFieldState } from './field-shell.tsx';

export type SliderFieldProps = Omit<
  ComponentProps<typeof Slider>,
  'value' | 'defaultValue' | 'onValueChange' | 'onValueCommit' | 'min' | 'max' | 'step'
> &
  SliderFieldConfig;

export function SliderField({
  label,
  description,
  className,
  controlClassName,
  min = 0,
  max = 100,
  step,
  showValue,
  disabled,
}: SliderFieldProps) {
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
      <Slider
        id={field.name}
        name={field.name}
        className={joinClassNames(controlClassName)}
        value={[field.state.value]}
        onValueChange={(value) => {
          const nextValue = typeof value === 'number' ? value : value[0];
          if (typeof nextValue === 'number') field.handleChange(nextValue);
        }}
        onBlur={field.handleBlur}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-invalid={invalid}
      />
      {showValue && <output htmlFor={field.name}>{field.state.value}</output>}
    </FieldShell>
  );
}
