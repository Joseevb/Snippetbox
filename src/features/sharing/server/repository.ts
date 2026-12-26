import { and, asc, eq, inArray } from 'drizzle-orm';

import { db } from '#/db/index';
import {
  collections,
  snippetsToCollections as members,
  shareRevocations,
  snippets,
} from '#/db/schema';
import { env } from '#/env';

import type { Edit, Invite, SharedView, Target } from '../schema';

import { sign, verify } from './token';

const hours = { hour: 1, day: 24, week: 168 };
const resource = ({ kind, id }: Target) => kind + '/' + id;
type Reader = Pick<typeof db, 'select'>;

function findTarget(reader: Reader, target: Target) {
  const { kind, id } = target;
  const current = eq(shareRevocations.resource, resource(target));
  const generation = shareRevocations.generation;
  if (kind === 'collection')
    return reader
      .select({ userId: collections.userId, title: collections.title, generation })
      .from(collections)
      .leftJoin(shareRevocations, current)
      .where(eq(collections.id, id))
      .get();
  return reader
    .select({ userId: snippets.userId, title: snippets.title, generation })
    .from(snippets)
    .leftJoin(shareRevocations, current)
    .where(and(eq(snippets.id, id), eq(snippets.secret, false)))
    .get();
}
async function checkOwner(target: Target, userId: string) {
  const row = await findTarget(db, target);
  if (row?.userId !== userId) throw new Error('Resource unavailable');
  return row;
}
export async function issueLink({ kind, id, access, lifetime }: Invite, userId: string) {
  const target = { kind, id };
  const { generation } = await checkOwner(target, userId);
  const expires = lifetime === 'permanent' ? null : Date.now() + hours[lifetime] * 3600000;
  return sign({ ...target, access, expires, generation }, env.BETTER_AUTH_SECRET);
}
export async function revokeLinks(target: Target, userId: string) {
  await checkOwner(target, userId);
  const next = crypto.randomUUID();
  await db
    .insert(shareRevocations)
    .values({ resource: resource(target), userId, generation: next })
    .onConflictDoUpdate({ target: shareRevocations.resource, set: { generation: next } })
    .run();
}

// Re-evaluate the exact same scope on each read and write, including live collection membership.
async function resolve(reader: Reader, token: string) {
  const grant = verify(token, env.BETTER_AUTH_SECRET);
  if (!grant) return null;
  const owner = await findTarget(reader, grant);
  if (!owner || grant.generation !== owner.generation) return null;
  const scope =
    grant.kind === 'snippet'
      ? eq(snippets.id, grant.id)
      : inArray(
          snippets.id,
          reader
            .select({ id: members.snippetId })
            .from(members)
            .where(and(eq(members.collectionId, grant.id), eq(members.userId, owner.userId))),
        );
  return {
    grant,
    title: owner.title,
    where: and(eq(snippets.userId, owner.userId), eq(snippets.secret, false), scope),
  };
}
export async function readLink(token: string): Promise<SharedView | null> {
  const shared = await resolve(db, token);
  if (!shared) return null;
  const { kind, access, expires } = shared.grant;
  const rows = await db
    .select({
      id: snippets.id,
      updatedAt: snippets.updatedAt,
      title: snippets.title,
      description: snippets.description,
      code: snippets.code,
      files: snippets.files,
      language: snippets.language,
    })
    .from(snippets)
    .where(shared.where)
    .orderBy(asc(snippets.title), asc(snippets.id))
    .all();
  return {
    kind,
    access,
    expires,
    title: shared.title,
    items: rows.map(({ updatedAt, ...item }) => ({ ...item, revision: updatedAt.getTime() })),
  };
}
export function editShared({ token, id, revision, content }: Edit) {
  return db.transaction(async (tx) => {
    const shared = await resolve(tx, token);
    if (shared?.grant.access !== 'write') return false;
    const updatedAt = new Date(Math.max(Date.now(), revision + 1));
    const saved = await tx
      .update(snippets)
      .set({ ...content, updatedAt })
      .where(and(shared.where, eq(snippets.id, id), eq(snippets.updatedAt, new Date(revision))))
      .returning({ id: snippets.id })
      .get();
    return !!saved;
  });
}
