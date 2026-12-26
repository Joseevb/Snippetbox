import * as z from 'zod';

import { authClient } from '#/lib/auth-client';
import { defineFormConfig } from '#/lib/form/define-form-config';

import { AccountForm } from './account-form';

const schema = z.object({ newEmail: z.email() });
const defaultValues = { newEmail: '' };
const config = defineFormConfig<z.infer<typeof schema>>()({
  newEmail: {
    type: 'email',
    label: 'New email address',
    autoComplete: 'email',
    description: 'Confirm the link sent to your new address to finish the change.',
  },
});
export function EmailForm() {
  return (
    <AccountForm
      defaultValues={defaultValues}
      schema={schema}
      config={config}
      label="Send verification link"
      success="If the address is available, check your inbox for a verification link."
      resetOnSuccess
      save={({ newEmail }) => authClient.changeEmail({ newEmail, callbackURL: '/account' })}
    />
  );
}
