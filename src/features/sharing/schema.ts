import * as z from 'zod';

import { snippetContentSchema } from '#/features/snippets/schemas/snippet.schema';

export const targetSchema = z.strictObject({
  kind: z.enum(['snippet', 'collection']),
  id: z.uuid(),
});
export const inviteSchema = targetSchema.extend({
  access: z.enum(['read', 'write']),
  lifetime: z.enum(['hour', 'day', 'week', 'permanent']),
});
export const grantSchema = targetSchema.extend({
  access: inviteSchema.shape.access,
  expires: z.number().int().positive().nullable(),
  generation: z.uuid().nullable(),
});
export const tokenSchema = z.string().min(1).max(1024);
export const editSchema = z.strictObject({
  token: tokenSchema,
  id: z.uuid(),
  revision: z.number().int(),
  content: snippetContentSchema,
});
export type Target = z.infer<typeof targetSchema>;
export type Invite = z.infer<typeof inviteSchema>;
export type Grant = z.infer<typeof grantSchema>;
export type Edit = z.infer<typeof editSchema>;
export type SharedItem = Edit['content'] & { id: string; revision: number };
export type SharedView = Pick<Grant, 'kind' | 'access' | 'expires'> & {
  title: string;
  items: Array<SharedItem>;
};
