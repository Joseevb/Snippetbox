import type { ReactNode } from 'react';

import type { SetConfig } from '#/lib/form/types.ts';

import { FieldDescription, FieldLegend, FieldSet } from '#/components/ui/field.tsx';

import { joinClassNames } from '../fields/field-shell.tsx';

export type FormSetProps = Omit<SetConfig<unknown>, 'items'> & { children: ReactNode };

export function FormSet({
  children,
  label,
  description,
  legendVariant = 'legend',
  className,
}: FormSetProps) {
  return (
    <FieldSet className={joinClassNames(className)}>
      {label && <FieldLegend variant={legendVariant}>{label}</FieldLegend>}
      {description && <FieldDescription>{description}</FieldDescription>}
      {children}
    </FieldSet>
  );
}
