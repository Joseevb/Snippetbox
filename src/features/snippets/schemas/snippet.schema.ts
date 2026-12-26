import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-orm/zod';
import * as z from 'zod';

import { snippets } from '#/db/schema.ts';

import { savedTreeSchema } from '../files/tree';

const omitFields = {
  secret: true,
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
} as const;

const titleSchema = (schema: z.ZodString) =>
  schema.trim().nonempty('Title is required').max(200, 'Title must be at most 200 characters');

const descriptionSchema = (schema: z.ZodString) =>
  schema.trim().max(1_000, 'Description must be at most 1,000 characters');

const codeSchema = (schema: z.ZodString) =>
  schema.min(1, 'Code is required').max(100_000, 'Code must be at most 100,000 characters');

const languageSchema = (schema: z.ZodString) =>
  schema.trim().nonempty('Language is required').max(50, 'Language identifier is too long');

export const snippetSelectSchema = createSelectSchema(snippets, {
  files: savedTreeSchema.default([]),
});

export const snippetInsertSchema = createInsertSchema(snippets, {
  title: titleSchema,
  description: descriptionSchema,
  files: savedTreeSchema.default([]),
  code: z.string().max(100_000),
  language: (schema) => languageSchema(schema).default('plaintext'),
})
  .omit(omitFields)
  .strict();

export const snippetUpdateSchema = createUpdateSchema(snippets, {
  title: titleSchema,
  description: descriptionSchema,
  files: savedTreeSchema,
  code: codeSchema,
  language: languageSchema,
})
  .omit({ ...omitFields, files: true })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    error: 'At least one field must be provided',
  });

export type Snippet = z.infer<typeof snippetSelectSchema>;
export type InsertSnippet = z.infer<typeof snippetInsertSchema>;
export type UpdateSnippet = z.infer<typeof snippetUpdateSchema>;

export function validateContent(
  value: { files: Array<unknown>; code: string },
  ctx: z.RefinementCtx,
) {
  if (!value.files.length && !value.code)
    ctx.addIssue({ code: 'custom', path: ['code'], message: 'Code is required' });
  if (value.files.length && value.code)
    ctx.addIssue({ code: 'custom', path: ['files'], message: 'Store code inside the files.' });
}
export const snippetFormSchema = snippetInsertSchema
  .pick({ title: true, description: true, language: true, code: true, files: true })
  .required()
  .extend({ collectionIds: z.array(z.string()) })
  .superRefine(validateContent);
export const snippetContentSchema = snippetInsertSchema
  .pick({ title: true, description: true, language: true, code: true, files: true })
  .required()
  .superRefine(validateContent);
export type SecretContent = z.infer<typeof snippetContentSchema>;
export type SnippetValues = z.infer<typeof snippetFormSchema>;
