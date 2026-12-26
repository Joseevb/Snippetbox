import type { Snippet } from '#/features/snippets/schemas/snippet.schema';

const sections = new Map([
  ['secrets', 'Secrets'],
  ['all', 'All snippets'],
  ['favorites', 'Favorites'],
  ['recent', 'Recently viewed'],
]);

export function searchSnippets(snippets: ReadonlyArray<Snippet>, query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return snippets;
  return snippets.filter((s) =>
    [
      s.title,
      s.description,
      s.language,
      s.code,
      ...s.files.flatMap((file) => [file.path, file.content]),
    ].some((value) => value?.toLowerCase().includes(term)),
  );
}

export function recentActivity(snippets: ReadonlyArray<Snippet>, limit = 5) {
  return snippets.toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).slice(0, limit);
}

export function libraryView(
  snippets: ReadonlyArray<Snippet>,
  recent: ReadonlyArray<string>,
  selected: string,
  search: string,
  collection?: { title: string; ids: ReadonlyArray<string> },
) {
  const secrets = snippets.filter((s) => s.secret);
  const favorites = snippets.filter((s) => s.favorite);
  const byId = new Map(snippets.map((s) => [s.id, s]));
  const history = recent.flatMap((id) => byId.get(id) ?? []);
  let source = snippets;
  if (collection) {
    const ids = new Set(collection.ids);
    source = snippets.filter((s) => ids.has(s.id));
  } else if (selected === 'secrets') source = secrets;
  else if (selected === 'favorites') source = favorites;
  else if (selected === 'recent') source = history;
  return {
    title: collection?.title ?? sections.get(selected) ?? 'All snippets',
    results: searchSnippets(source, search),
    counts: {
      secrets: secrets.length,
      all: snippets.length,
      favorites: favorites.length,
      recent: history.length,
    },
  };
}
