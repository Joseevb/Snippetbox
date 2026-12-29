import { useRouter } from '@tanstack/react-router';
import * as z from 'zod';

import { FormRenderer } from '#/components/form/form-renderer.tsx';
import { signUp } from '#/lib/auth-client.ts';
import { authResult } from '#/lib/auth-result';
import { defineFormConfig } from '#/lib/form/define-form-config.ts';
import { useAppForm } from '#/lib/form/form-hook.ts';
import { setSubmitError } from '#/lib/form/set-submit-error';
import { passwordSchema, requiredString } from '#/lib/zod.ts';

const signUpSchema = z
  .object({
    firstName: requiredString('First name is required'),
    lastName: requiredString('Last name is required'),
    email: requiredString('Email is required', z.email('Please enter a valid email address')),
    password: passwordSchema,
    confirmPassword: requiredString('Confirm Password is required'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

const defaultValues: SignUpInput = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

const fieldConfigs = defineFormConfig<SignUpInput>()({
  name: {
    type: 'group',
    columns: 2,
    items: {
      firstName: { type: 'text', label: 'First name', autoComplete: 'given-name' },
      lastName: { type: 'text', label: 'Last name', autoComplete: 'family-name' },
    },
  },
  email: { type: 'email', label: 'Email', placeholder: 'you@example.com', autoComplete: 'email' },
  password: {
    type: 'password',
    label: 'Password',
    autoComplete: 'new-password',
    description: 'Use 8+ characters with uppercase, lowercase, a number and a symbol.',
  },
  confirmPassword: { type: 'password', label: 'Confirm password', autoComplete: 'new-password' },
});

export function SignUpForm() {
  const router = useRouter();
  const form = useAppForm({
    defaultValues,
    validators: {
      onSubmit: signUpSchema,
    },
    onSubmit: async ({ value, formApi }) => {
      const result = await authResult(() =>
        signUp.email({
          name: [value.firstName, value.lastName].join(' '),
          email: value.email,
          password: value.password,
        }),
      );
      if (result.isErr()) return setSubmitError(formApi, result.error);
      await router.invalidate();
    },
  });
  return (
    <form.AppForm>
      <form
        method="post"
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          form.handleSubmit();
        }}
      >
        <FormRenderer form={form} config={fieldConfigs} className="gap-4" />
        <form.FormErrors className="text-sm text-destructive" />
        <form.SubmitButton className="h-10 w-full bg-mint text-editor hover:bg-mint/90">
          Sign up
        </form.SubmitButton>
      </form>
    </form.AppForm>
  );
}
