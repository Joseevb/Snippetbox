import type { Resend } from 'resend';

import { Result } from 'better-result';

export async function sendVerificationEmail(resend: Resend, from: string, to: string, url: string) {
  const key = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url));
  const response = await Result.tryPromise(() =>
    resend.emails.send(
      {
        from: `Snippetbox <${from}>`,
        to,
        subject: 'Verify your Snippetbox email',
        text: `Confirm your email address for Snippetbox by opening this link:\n\n${url}\n\nIf you didn't request this, ignore this message.`,
      },
      { idempotencyKey: 'verify-email/' + Buffer.from(key).toString('hex') },
    ),
  );
  if (response.isErr()) return Result.err('transport_error');
  if (response.value.error) return Result.err(response.value.error.name);
  return Result.ok(response.value.data.id);
}
