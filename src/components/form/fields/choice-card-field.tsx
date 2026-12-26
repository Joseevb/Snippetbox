import type { ChoiceCardFieldConfig } from '#/lib/form/types.ts';

import { FieldDescription, FieldError, FieldLabel } from '#/components/ui/field.tsx';

import { useFieldState } from './field-shell.tsx';

export type ChoiceCardFieldProps = ChoiceCardFieldConfig;

export function ChoiceCardField({
  label,
  description,
  options,
  className,
  controlClassName,
  disabled,
}: ChoiceCardFieldProps) {
  const { field, errors, invalid } = useFieldState<string>();
  return (
    <div
      className={['grid gap-2', className].flat().filter(Boolean).join(' ')}
      data-invalid={invalid}
    >
      {label && <FieldLabel>{label}</FieldLabel>}
      {description && <FieldDescription>{description}</FieldDescription>}
      <div
        role="radiogroup"
        aria-label={label}
        className={['grid gap-2 sm:grid-cols-2', controlClassName].flat().filter(Boolean).join(' ')}
      >
        {options.map((option) => {
          const selected = field.state.value === option.value;
          return (
            <label
              key={option.value}
              className="flex min-h-16 cursor-pointer flex-col items-start gap-1 border p-3 text-left has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-disabled:opacity-50"
            >
              <input
                type="radio"
                className="sr-only"
                name={field.name}
                value={option.value}
                checked={selected}
                disabled={disabled || option.disabled}
                onChange={() => field.handleChange(option.value)}
                onBlur={field.handleBlur}
              />
              {option.icon}
              <span className="font-medium">{option.label}</span>
              {option.description && (
                <span className="text-muted-foreground">{option.description}</span>
              )}
            </label>
          );
        })}
      </div>
      {invalid && <FieldError errors={errors} />}
    </div>
  );
}
