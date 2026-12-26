import type { ReactNode } from 'react';

import type { Snippet } from '#/features/snippets/schemas/snippet.schema';

import { Badge } from '#/components/ui/badge';

import { SnippetCard } from './snippet-card';

interface ListProps {
  title: string;
  results: ReadonlyArray<Snippet>;
  now: number;
  busy: boolean;
  active: string | null | undefined;
  onToggle: (id: string) => void;
  onFavorite: (snippet: Snippet) => void;
  children: ReactNode;
}
export function SnippetList({
  title,
  results,
  now,
  busy,
  active,
  onToggle,
  onFavorite,
  children,
}: Readonly<ListProps>) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex h-[26px] items-center justify-between gap-3">
        <h1 className="truncate text-sm font-semibold lg:text-base">{title}</h1>
        <Badge className="rounded-full bg-mint/15 text-mint">
          {results.length} snippet{results.length === 1 ? '' : 's'}
        </Badge>
      </div>
      {children}
      {results.map((s) => (
        <SnippetCard
          key={s.id}
          snippet={s}
          now={now}
          busy={busy}
          expanded={active === s.id}
          onToggle={() => onToggle(s.id)}
          onFavorite={() => onFavorite(s)}
        />
      ))}
    </section>
  );
}
