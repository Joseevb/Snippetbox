import * as z from 'zod';

import { authClient } from '#/lib/auth-client';
import { defineFormConfig } from '#/lib/form/define-form-config';
import { passwordSchema } from '#/lib/zod';

import { AccountForm } from './account-form';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: passwordSchema.max(128),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });
const defaultValues = { currentPassword: '', newPassword: '', confirmPassword: '' };
const config = defineFormConfig<z.infer<typeof schema>>()({
  currentPassword: {
    type: 'password',
    label: 'Current password',
    autoComplete: 'current-password',
  },
  newPassword: {
    type: 'password',
    label: 'New password',
    autoComplete: 'new-password',
    description: 'Use at least 8 characters with uppercase, lowercase, a number and a symbol.',
  },
  confirmPassword: {
    type: 'password',
    label: 'Confirm new password',
    autoComplete: 'new-password',
  },
});

export function PasswordForm() {
  return (
    <AccountForm
      defaultValues={defaultValues}
      schema={schema}
      config={config}
      label="Change password"
      success="Password changed. Other sessions signed out."
      resetOnSuccess
      save={({ currentPassword, newPassword }) =>
        authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })
      }
    />
  );
}
