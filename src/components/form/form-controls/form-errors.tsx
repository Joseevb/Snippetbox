import type { ReactNode } from 'react';

import { useSelector } from '@tanstack/react-form';

import { useFormContext } from '#/lib/form/form-context.ts';
import { keyedItems } from '#/lib/keyed-items';

export type FormErrorsProps = {
  className?: string;
  title?: ReactNode;
  renderError?: (error: unknown, index: number) => ReactNode;
};

function defaultErrorMessage(error: unknown): ReactNode {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = error.message;
    return typeof message === 'string' ? message : null;
  }
  return null;
}

export function FormErrors({
  className,
  title,
  renderError = defaultErrorMessage,
}: Readonly<FormErrorsProps>) {
  const form = useFormContext();
  const errors = useSelector(form.store, (state) => state.errors);

  if (errors.length === 0) return null;

  return (
    <div className={className} role="alert" aria-live="polite">
      {title}
      <ul>
        {keyedItems(errors, (error) => String(defaultErrorMessage(error) ?? error)).map(
          ({ item: error, key }, index) => {
            const renderedError = renderError(error, index);
            return renderedError == null ? null : <li key={key}>{renderedError}</li>;
          },
        )}
      </ul>
    </div>
  );
}
