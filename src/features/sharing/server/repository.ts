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
function generation(target: Target) {
  return (
    db
      .select()
      .from(shareRevocations)
      .where(eq(shareRevocations.resource, resource(target)))
      .get()?.generation ?? null
  );
}
function findTarget({ kind, id }: Target) {
  if (kind === 'collection')
    return db
      .select({ userId: collections.userId, title: collections.title })
      .from(collections)
      .where(eq(collections.id, id))
      .get();
  return db
    .select({ userId: snippets.userId, title: snippets.title })
    .from(snippets)
    .where(and(eq(snippets.id, id), eq(snippets.secret, false)))
    .get();
}
function checkOwner(target: Target, userId: string) {
  if (findTarget(target)?.userId !== userId) throw new Error('Resource unavailable');
}
export function issueLink({ kind, id, access, lifetime }: Invite, userId: string) {
  const target = { kind, id };
  checkOwner(target, userId);
  const expires = lifetime === 'permanent' ? null : Date.now() + hours[lifetime] * 3600000;
  return sign(
    { ...target, access, expires, generation: generation(target) },
    env.BETTER_AUTH_SECRET,
  );
}
export function revokeLinks(target: Target, userId: string) {
  checkOwner(target, userId);
  const next = crypto.randomUUID();
  db.insert(shareRevocations)
    .values({ resource: resource(target), userId, generation: next })
    .onConflictDoUpdate({ target: shareRevocations.resource, set: { generation: next } })
    .run();
}

// Re-evaluate the exact same scope on each read and write, including live collection membership.
function resolve(token: string) {
  const grant = verify(token, env.BETTER_AUTH_SECRET);
  if (!grant || grant.generation !== generation(grant)) return null;
  const owner = findTarget(grant);
  if (!owner) return null;
  const scope =
    grant.kind === 'snippet'
      ? eq(snippets.id, grant.id)
      : inArray(
          snippets.id,
          db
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
export function readLink(token: string): SharedView | null {
  const shared = resolve(token);
  if (!shared) return null;
  const { kind, access, expires } = shared.grant;
  const rows = db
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
  return db.transaction((tx) => {
    const shared = resolve(token);
    if (shared?.grant.access !== 'write') return false;
    const updatedAt = new Date(Math.max(Date.now(), revision + 1));
    const saved = tx
      .update(snippets)
      .set({ ...content, updatedAt })
      .where(and(shared.where, eq(snippets.id, id), eq(snippets.updatedAt, new Date(revision))))
      .returning({ id: snippets.id })
      .get();
    return !!saved;
  });
}
