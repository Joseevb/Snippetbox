import { createServerFn } from '@tanstack/react-start';
import * as z from 'zod';

import { ensureAuthenticated } from '#/lib/auth.middlerware';

import { importSchema } from '../schemas/import.schema';
import { copyLibrary } from './import.repository';

export const importLibrary = createServerFn({ method: 'POST' })
  .middleware([ensureAuthenticated])
  .validator(importSchema.extend({ expectedUserId: z.string() }))
  .handler(({ data, context }) => {
    if (data.expectedUserId !== context.user.id) throw new Error('Account changed');
    return copyLibrary(context.user.id, data);
  });
