import type { ReactNode } from 'react';

import { useSelector } from '@tanstack/react-form';

import type { FieldProps } from '#/lib/form/types.ts';

import { Field, FieldDescription, FieldError, FieldLabel } from '#/components/ui/field.tsx';
import { useFieldContext } from '#/lib/form/form-context.ts';

export function joinClassNames(...values: Array<string | ReadonlyArray<string> | undefined>) {
  return values
    .flatMap((value) => (typeof value === 'string' ? [value] : (value ?? [])))
    .filter(Boolean)
    .join(' ');
}

export function useFieldState<TValue>() {
  const field = useFieldContext<TValue>();
  const meta = useSelector(field.store, (state) => state.meta);
  const invalid = meta.isTouched && !meta.isValid;
  return { field, errors: meta.errors, invalid };
}

export function FieldShell({
  name,
  label,
  description,
  className,
  invalid,
  errors,
  orientation = 'vertical',
  children,
}: Readonly<{
  label?: FieldProps['label'];
  description?: FieldProps['description'];
  orientation?: FieldProps['orientation'];
  className?: FieldProps['className'];
  name: string;
  invalid: boolean;
  errors: Array<{ message?: string } | undefined>;
  children: ReactNode;
}>) {
  return (
    <Field data-invalid={invalid} orientation={orientation} className={joinClassNames(className)}>
      {label && <FieldLabel htmlFor={name}>{label}</FieldLabel>}
      {children}
      {description && <FieldDescription>{description}</FieldDescription>}
      {invalid && <FieldError errors={errors} />}
    </Field>
  );
}
