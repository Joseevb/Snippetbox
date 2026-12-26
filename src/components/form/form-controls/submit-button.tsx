import type { ComponentProps, ReactNode } from 'react';

import { useSelector } from '@tanstack/react-form';

import { Button } from '#/components/ui/button.tsx';
import { useFormContext } from '#/lib/form/form-context.ts';

export type SubmitButtonProps = Omit<ComponentProps<typeof Button>, 'type'> & {
  children?: ReactNode;
  submittingLabel?: ReactNode;
};

export function SubmitButton({
  children,
  submittingLabel = 'Submitting…',
  disabled,
  ...props
}: SubmitButtonProps) {
  const form = useFormContext();
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);

  return (
    <Button {...props} type="submit" disabled={disabled ?? isSubmitting}>
      {isSubmitting ? submittingLabel : (children ?? 'Submit')}
    </Button>
  );
}
