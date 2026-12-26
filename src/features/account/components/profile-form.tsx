import { useRouter } from '@tanstack/react-router';
import * as z from 'zod';

import { authClient } from '#/lib/auth-client';
import { defineFormConfig } from '#/lib/form/define-form-config';

import { AccountForm } from './account-form';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100),
  image: z.union([z.literal(''), z.url({ protocol: /^https$/, error: 'Use an HTTPS image URL' })]),
});
const config = defineFormConfig<z.infer<typeof schema>>()({
  name: { type: 'text', label: 'Display name', autoComplete: 'name' },
  image: {
    type: 'url',
    label: 'Profile image URL',
    placeholder: 'https://example.com/avatar.png',
    description: 'Leave blank to use your initial.',
  },
});

export function ProfileForm({ name, image }: Readonly<{ name: string; image: string | null }>) {
  const router = useRouter();
  return (
    <AccountForm
      defaultValues={{ name, image: image ?? '' }}
      schema={schema}
      config={config}
      label="Save profile"
      success="Profile saved."
      save={async (values) => {
        const result = await authClient.updateUser({
          name: values.name,
          image: values.image || null,
        });
        if (!result.error) await router.invalidate();
        return result;
      }}
    />
  );
}
