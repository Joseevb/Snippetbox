import { useRouter } from '@tanstack/react-router';
import * as z from 'zod';

import { FormRenderer } from '#/components/form/form-renderer.tsx';
import { signIn } from '#/lib/auth-client.ts';
import { authResult } from '#/lib/auth-result';
import { defineFormConfig } from '#/lib/form/define-form-config.ts';
import { useAppForm } from '#/lib/form/form-hook.ts';
import { setSubmitError } from '#/lib/form/set-submit-error';
import { requiredString } from '#/lib/zod.ts';

const signInSchema = z.object({
  email: requiredString('Email is required', z.email('Please enter a valid email address')),
  password: requiredString('Password is required'),
  rememberMe: z.boolean(),
});

export type SignInInput = z.infer<typeof signInSchema>;

const defaultValues: SignInInput = {
  email: '',
  password: '',
  rememberMe: false,
};

const fieldConfigs = defineFormConfig<SignInInput>()({
  email: { type: 'email', label: 'Email', placeholder: 'you@example.com', autoComplete: 'email' },
  password: {
    type: 'password',
    label: 'Password',
    placeholder: 'Enter your password',
    autoComplete: 'current-password',
  },
  rememberMe: {
    type: 'checkbox',
    label: 'Remember me',
  },
});

export function SignInForm() {
  const router = useRouter();
  const form = useAppForm({
    defaultValues,

    validators: {
      onSubmit: signInSchema,
    },

    onSubmit: async ({ value, formApi }) => {
      const result = await authResult(() => signIn.email(value));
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
          Sign in
        </form.SubmitButton>
      </form>
    </form.AppForm>
  );
}
