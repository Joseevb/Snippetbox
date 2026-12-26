import type { ReactNode } from 'react';

import type { LayoutProps } from '#/lib/form/types.ts';

import { FieldGroup } from '#/components/ui/field.tsx';

export type FormGroupProps = LayoutProps & { children: ReactNode };

export function FormGroup({
  children,
  orientation = 'vertical',
  align,
  justify,
  gap = 4,
  wrap,
  columns,
  className,
}: FormGroupProps) {
  const layoutClass = columns
    ? 'grid'
    : { vertical: 'flex-col', horizontal: 'flex-row', responsive: 'flex-col md:flex-row' }[
        orientation
      ];
  return (
    <FieldGroup
      className={['*:data-[slot=field-group]:gap-4', layoutClass, className]
        .flat()
        .filter(Boolean)
        .join(' ')}
      data-orientation={orientation}
      style={{
        gap: `${gap * 0.25}rem`,
        ...(columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : {}),
        ...(align ? { alignItems: align } : {}),
        ...(justify ? { justifyContent: justify } : {}),
        ...(wrap ? { flexWrap: 'wrap' } : {}),
      }}
    >
      {children}
    </FieldGroup>
  );
}
