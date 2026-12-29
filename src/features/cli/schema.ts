import * as z from 'zod';

export const tokenForm = z.strictObject({
  name: z.string().trim().min(1).max(64),
  days: z.enum(['1', '7', '30']),
  grant: z.union([
    z.literal('library'),
    z.templateLiteral([z.enum(['snippet', 'collection']), ':', z.uuid()]),
  ]),
});
export type TokenForm = z.infer<typeof tokenForm>;

const callback = z
  .string()
  .regex(/^http:\/\/127\.0\.0\.1:[1-9]\d{3,4}\/callback$/)
  .refine((raw) => {
    const port = Number(raw.split(':')[2]?.split('/')[0]);
    return port >= 1024 && port <= 65535;
  });
const client = { client_id: z.literal('snippetbox-cli'), redirect_uri: callback };
export const consent = z.object({
  ...client,
  response_type: z.literal('code'),
  state: z.string().regex(/^[A-Za-z0-9_-]{20,128}$/),
  code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code_challenge_method: z.literal('S256'),
});
export const exchangeForm = z.strictObject({
  ...client,
  grant_type: z.literal('authorization_code'),
  device_name: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[^\p{Cc}]+$/u)
    .optional(),
  code: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code_verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/),
});

export const refreshForm = z.strictObject({
  client_id: client.client_id,
  grant_type: z.literal('refresh_token'),
  refresh_token: z.string().regex(/^sbxr_[A-Za-z0-9_-]{43}$/),
});
export const tokenRequest = z.discriminatedUnion('grant_type', [exchangeForm, refreshForm]);
