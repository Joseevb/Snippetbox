import type { ComponentProps } from 'react';

import { Button } from '#/components/ui/button.tsx';
import { useFormContext } from '#/lib/form/form-context.ts';

export type ResetButtonProps = Omit<ComponentProps<typeof Button>, 'type'> & {
  onReset?: () => void;
};

export function ResetButton({ children = 'Reset', onClick, onReset, ...props }: ResetButtonProps) {
  const form = useFormContext();

  const handleClick: NonNullable<ComponentProps<typeof Button>['onClick']> = (event) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    form.reset();
    onReset?.();
  };

  return (
    <Button {...props} type="button" onClick={handleClick}>
      {children}
    </Button>
  );
}
