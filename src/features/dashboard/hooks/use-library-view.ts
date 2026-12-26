import { useState } from 'react';

import type { Library } from '../types';

import { libraryView } from '../lib/library';

export function useLibraryView({ memberships, collections, snippets, recent }: Library) {
  const [selected, setSelected] = useState('all');
  const [expanded, setExpanded] = useState<string | null | undefined>(undefined);
  const [search, setSearch] = useState('');
  const folder = collections.find((c) => c.id === selected);
  const data = libraryView(
    snippets,
    recent,
    selected,
    search,
    folder
      ? {
          title: folder.title,
          ids: memberships.filter((m) => m.collectionId === selected).map((m) => m.snippetId),
        }
      : undefined,
  );
  function select(id: string) {
    setSelected(id);
    setSearch('');
    setExpanded(undefined);
  }
  function filter(value: string) {
    setSearch(value);
    setExpanded(undefined);
  }
  return {
    ...data,
    selected,
    select,
    search,
    filter,
    active: expanded === undefined ? data.results[0]?.id : expanded,
    expand: setExpanded,
  };
}
