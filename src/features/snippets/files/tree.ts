import * as z from 'zod';

export type Entry = { path: string; content: string | null };
export const maxEntries = 500;
export const maxBytes = 2_000_000;
export const parentPath = (path: string) => path.split('/').slice(0, -1).join('/');
export const basename = (path: string) => path.split('/').at(-1) ?? '';
export const joinPath = (parent: string, name: string) => (parent ? parent + '/' + name : name);
export const languageOf = (path: string, fallback: string) =>
  basename(path).includes('.')
    ? basename(path).split('.').at(-1)?.toLowerCase() || fallback
    : fallback;
export const inside = (path: string, root: string) => path === root || path.startsWith(root + '/');

function validPath(path: string) {
  const parts = path.split('/');
  return (
    parts.length <= 32 &&
    parts.every(
      (name) =>
        name.length > 0 &&
        name.length <= 255 &&
        name === name.trim() &&
        name !== '.' &&
        !name.endsWith('.') &&
        !/[\\:*?"<>|\p{Cc}]/u.test(name),
    )
  );
}

export const entrySchema = z.object({
  path: z
    .string()
    .max(1024)
    .refine(validPath, 'Use relative paths with valid file and folder names.'),
  content: z
    .string()
    .refine((value) => !value.includes('\0'), 'Only text files are supported.')
    .nullable(),
});

export const treeSchema = z
  .array(entrySchema)
  .max(maxEntries)
  .superRefine((entries, ctx) => {
    const paths = new Map(entries.map((entry) => [entry.path, entry]));
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (paths.size !== entries.length) return issue('That path already exists.');
    let bytes = 0;
    const encoder = new TextEncoder();
    for (const { path, content } of entries) {
      const parent = parentPath(path);
      if (parent && paths.get(parent)?.content !== null)
        return issue('Missing folder or conflicting file at ' + parent);
      bytes += encoder.encode(content ?? '').length;
      if (bytes > maxBytes) return issue('The combined text must be at most 2 MB.');
    }
  });

export const savedTreeSchema = treeSchema.refine(
  (items) => !items.length || items.some((item) => item.content !== null),
  'Add at least one file before saving.',
);

export function addEntries(entries: Array<Entry>, incoming: Array<Entry>) {
  const next = [...entries];
  const folders = new Set(entries.filter((item) => item.content === null).map((item) => item.path));
  for (const item of incoming) {
    if (!entrySchema.safeParse(item).success) return treeSchema.safeParse([...entries, item]);
    let path = '';
    for (const part of item.path.split('/').slice(0, -1)) {
      path = joinPath(path, part);
      if (!folders.has(path)) {
        folders.add(path);
        next.push({ path, content: null });
      }
    }
    if (item.content === null) folders.add(item.path);
    next.push(item);
    if (next.length > maxEntries) break;
  }
  return treeSchema.safeParse(next);
}

export function moveEntry(entries: Array<Entry>, source: string, target: string) {
  return treeSchema.safeParse(
    entries.map((item) =>
      inside(item.path, source) ? { ...item, path: target + item.path.slice(source.length) } : item,
    ),
  );
}
