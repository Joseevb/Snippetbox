import * as z from 'zod';

export const maxEncodedSize = 6_000_000;
// Base64 encodes three bytes per four characters. AES-GCM appends a 16-byte tag.
export const maxPlainBytes = (maxEncodedSize * 3) / 4 - 16;
const base64 = z.base64();
const unpadded = base64.regex(/^[a-zA-Z0-9+/]+$/);
const nonce = unpadded.length(16);
const wrapped = z.strictObject({ iv: nonce, data: unpadded.length(64) });
export const vaultSchema = z.strictObject({
  version: z.literal(1),
  salt: base64.length(24).endsWith('=='),
  password: wrapped,
  recovery: wrapped.nullable(),
});
export const payloadSchema = z.strictObject({
  version: z.literal(1),
  key: wrapped,
  body: z.strictObject({ iv: nonce, data: base64.min(24).max(maxEncodedSize) }),
});
export type VaultEnvelope = z.infer<typeof vaultSchema>;
export type SecretPayload = z.infer<typeof payloadSchema>;
