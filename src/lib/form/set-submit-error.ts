import type { AnyFormApi } from '@tanstack/react-form';

// Client forms have no server validator, so their inferred onServer slot is undefined.
export function setSubmitError(form: Pick<AnyFormApi, 'setErrorMap'>, message: string) {
  form.setErrorMap({ onServer: message });
}
