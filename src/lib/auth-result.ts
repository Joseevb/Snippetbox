import { Result } from 'better-result';

type AuthResponse = { error: { message?: string | undefined } | null };

export async function authResult(request: () => Promise<AuthResponse>) {
  const result = await Result.tryPromise(request);
  if (result.isErr()) return Result.err('Could not reach the server. Please try again.');
  const { error } = result.value;
  return error
    ? Result.err(error.message || 'Authentication failed. Please try again.')
    : Result.ok(undefined);
}
