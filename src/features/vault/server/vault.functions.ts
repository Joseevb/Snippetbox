import { createServerFn } from '@tanstack/react-start';
import { and, eq } from 'drizzle-orm';
import * as z from 'zod';

import { db } from '#/db/index';
import { secrets, snippets, snippetsToCollections, vaults } from '#/db/schema';
import { ensureAuthenticated } from '#/lib/auth.middlerware';

import { payloadSchema, vaultSchema } from '../envelopes';

const post = createServerFn({ method: 'POST' }).middleware([ensureAuthenticated]);
const revision = z.number().int().positive();
function owner(expected: string, actual: string) {
  if (expected !== actual) throw new Error('Session changed');
  return actual;
}
export const readVault = post
  .validator(z.strictObject({ userId: z.string() }))
  .handler(async ({ data, context }) => {
    const userId = owner(data.userId, context.user.id);
    const row = await db.select().from(vaults).where(eq(vaults.userId, userId)).get();
    return row
      ? { revision: row.revision, envelope: vaultSchema.parse(JSON.parse(row.envelope)) }
      : null;
  });
export const writeVault = post
  .validator(
    z.strictObject({ userId: z.string(), previous: revision.nullable(), envelope: vaultSchema }),
  )
  .handler(async ({ data, context }) => {
    const userId = owner(data.userId, context.user.id);
    const envelope = JSON.stringify(data.envelope);
    if (data.previous === null) {
      await db.insert(vaults).values({ userId, envelope }).run();
      return 1;
    }
    const next = data.previous + 1;
    const updated = await db
      .update(vaults)
      .set({ envelope, revision: next })
      .where(and(eq(vaults.userId, userId), eq(vaults.revision, data.previous)))
      .returning()
      .get();
    if (!updated) throw new Error('Vault changed');
    return next;
  });
export const readSecret = post
  .validator(z.strictObject({ userId: z.string(), id: z.uuid() }))
  .handler(async ({ data, context }) => {
    const userId = owner(data.userId, context.user.id);
    const row = await db
      .select()
      .from(secrets)
      .where(and(eq(secrets.userId, userId), eq(secrets.snippetId, data.id)))
      .get();
    if (!row) throw new Error('Secret unavailable');
    return payloadSchema.parse(JSON.parse(row.payload));
  });
export const writeSecret = post
  .validator(
    z.strictObject({
      userId: z.string(),
      id: z.uuid(),
      revision,
      editing: z.boolean(),
      payload: payloadSchema,
      collectionIds: z.array(z.uuid()),
    }),
  )
  .handler(async ({ data, context }) => {
    const userId = owner(data.userId, context.user.id);
    const { id, editing } = data;
    const payload = JSON.stringify(data.payload);
    return db.transaction(async (tx) => {
      if (
        !(await tx
          .select({ id: vaults.userId })
          .from(vaults)
          .where(and(eq(vaults.userId, userId), eq(vaults.revision, data.revision)))
          .get())
      )
        throw new Error('Vault changed');
      const row = editing
        ? await tx
            .update(snippets)
            .set({ updatedAt: new Date() })
            .where(and(eq(snippets.id, id), eq(snippets.userId, userId), eq(snippets.secret, true)))
            .returning()
            .get()
        : await tx
            .insert(snippets)
            .values({
              userId,
              id,
              secret: true,
              title: 'Encrypted snippet',
              code: '',
              language: 'encrypted',
            })
            .returning()
            .get();
      if (!row) throw new Error('Secret unavailable');
      if (editing) {
        const saved = await tx
          .update(secrets)
          .set({ payload })
          .where(and(eq(secrets.snippetId, id), eq(secrets.userId, userId)))
          .returning({ id: secrets.snippetId })
          .get();
        if (!saved) throw new Error('Secret unavailable');
        await tx
          .delete(snippetsToCollections)
          .where(
            and(eq(snippetsToCollections.snippetId, id), eq(snippetsToCollections.userId, userId)),
          )
          .run();
      } else await tx.insert(secrets).values({ userId, snippetId: id, payload }).run();
      const links = Array.from(new Set(data.collectionIds), (collectionId) => ({
        snippetId: id,
        collectionId,
        userId,
      }));
      if (links.length) await tx.insert(snippetsToCollections).values(links).run();
      return row;
    });
  });
