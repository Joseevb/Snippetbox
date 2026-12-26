import * as z from 'zod';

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
  body: z.strictObject({ iv: nonce, data: base64.min(24).max(6_000_000) }),
});
export type VaultEnvelope = z.infer<typeof vaultSchema>;
export type SecretPayload = z.infer<typeof payloadSchema>;
