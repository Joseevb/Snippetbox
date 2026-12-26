import * as z from 'zod';

const base64 = z.base64();
const wrapped = z.strictObject({ iv: base64.length(16), data: base64.length(64) });
export const vaultSchema = z.strictObject({
  version: z.literal(1),
  salt: base64.length(24),
  password: wrapped,
  recovery: wrapped.nullable(),
});
export const payloadSchema = z.strictObject({
  version: z.literal(1),
  key: wrapped,
  body: z.strictObject({ iv: base64.length(16), data: base64.min(24).max(6_000_000) }),
});
export type VaultEnvelope = z.infer<typeof vaultSchema>;
export type SecretPayload = z.infer<typeof payloadSchema>;
