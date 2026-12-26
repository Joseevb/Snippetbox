import { Resend } from 'resend';
import { expect, it, vi } from 'vite-plus/test';

import { sendVerificationEmail } from './verification-email';

const sender = 'sender@example.com';
const recipient = 'user@example.com';
const url = 'https://example.com/verify?token=private';

it('sends the verification link and uses a stable, opaque retry key', async () => {
  const resend = new Resend('re_test');
  const send = vi
    .spyOn(resend.emails, 'send')
    .mockResolvedValue({ data: { id: 'message' }, error: null, headers: null });
  const result = await sendVerificationEmail(resend, sender, recipient, url);
  expect(result.isOk()).toBe(true);
  await sendVerificationEmail(resend, sender, recipient, url);
  const [message, options] = send.mock.calls[0]!;
  expect(message).toMatchObject({
    from: 'Snippetbox <sender@example.com>',
    to: recipient,
    text: expect.stringContaining(url),
  });
  expect(options?.idempotencyKey).toMatch(/^verify-email\/[a-f0-9]{64}$/);
  expect(send.mock.calls[1]?.[1]).toEqual(options);
});

it('handles SDK errors and transport failures without leaking the link', async () => {
  const resend = new Resend('re_test');
  vi.spyOn(resend.emails, 'send')
    .mockResolvedValueOnce({
      data: null,
      error: { name: 'validation_error', message: url, statusCode: 422 },
      headers: null,
    })
    .mockRejectedValueOnce(new Error(url));
  for (const reason of ['validation_error', 'transport_error']) {
    const result = await sendVerificationEmail(resend, sender, recipient, url);
    expect(result.isErr() && result.error).toBe(reason);
  }
});
