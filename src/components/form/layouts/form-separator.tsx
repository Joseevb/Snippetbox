import type { SeparatorConfig } from '#/lib/form/types.ts';

import { FieldSeparator } from '#/components/ui/field.tsx';

import { joinClassNames } from '../fields/field-shell.tsx';

export function FormSeparator({ label, className }: Readonly<SeparatorConfig>) {
  return <FieldSeparator className={joinClassNames(className)}>{label}</FieldSeparator>;
}
