import { expect, it } from 'vite-plus/test';

import { authResult } from './auth-result';

it('accepts a successful Better Auth response', async () => {
  const result = await authResult(() => Promise.resolve({ error: null }));
  expect(result.isOk()).toBe(true);
});

it('preserves the message from a rejected login', async () => {
  const result = await authResult(() =>
    Promise.resolve({ error: { message: 'Invalid credentials' } }),
  );
  expect(result.isErr() && result.error).toBe('Invalid credentials');
});

it('handles transport failures without exposing internal details', async () => {
  const result = await authResult(() => Promise.reject(new Error('private details')));
  expect(result.isErr() && result.error).toBe('Could not reach the server. Please try again.');
});
