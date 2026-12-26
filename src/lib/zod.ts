import * as z from 'zod';

export const passwordSchema = z
  .string('Password is required')
  .min(8, 'Password must contain at least 8 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/\d/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const requiredString = <TSchema extends z.ZodType<string>>(
  nonemptyMessage = 'This field is required',
  schema: TSchema = z.string() as unknown as TSchema,
) =>
  schema.refine((value) => value.trim().length > 0, {
    error: nonemptyMessage,
  });
