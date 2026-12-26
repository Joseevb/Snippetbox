import { Lock, Star } from 'lucide-react';
import { useState } from 'react';

import type { Snippet } from '#/features/snippets/schemas/snippet.schema';

import { Badge } from '#/components/ui/badge';
import { Button } from '#/components/ui/button';
import { Card, CardDescription, CardTitle } from '#/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '#/components/ui/collapsible';
import { ShareDialog } from '#/features/sharing/components/share-dialog';
import { DeleteSnippet } from '#/features/snippets/components/delete-snippet';
import { SnippetMenu, SnippetOptions } from '#/features/snippets/components/snippet-menu';
import { FilePreview } from '#/features/snippets/files/file-preview';
import { useVault } from '#/features/vault/vault-provider';

import { updatedLabel } from '../lib/updated-label';
import { useLibraryState } from '../library-provider';
import { CodePreview } from './code-preview';

interface CardProps {
  snippet: Snippet;
  now: number;
  expanded: boolean;
  onToggle: () => void;
  onFavorite: () => void;
  busy: boolean;
}
export function SnippetCard({
  snippet,
  expanded,
  now,
  onToggle,
  onFavorite,
  busy,
}: Readonly<CardProps>) {
  const { session, contents, request } = useVault();
  const [revealed, reveal] = useState(false);
  if (!expanded && revealed) reveal(false);
  const ready = !!contents[snippet.id];
  function secretControl() {
    if (!session) return <Button onClick={request}>Unlock vault</Button>;
    if (!ready)
      return <p>{contents[snippet.id] === null ? 'Cannot open secret' : 'Decrypting…'}</p>;
    return (
      <Button variant="outline" onClick={() => reveal(!revealed)}>
        {revealed ? 'Hide secret' : 'Reveal secret'}
      </Button>
    );
  }
  const [deleting, setDeleting] = useState(false);
  const [{ user }] = useLibraryState();
  const [sharing, setSharing] = useState(false);
  const actions = {
    onShare: user && !snippet.secret ? () => setSharing(true) : undefined,
    snippet,
    busy,
    onFavorite,
    onDelete: () => setDeleting(true),
  };
  const count = snippet.files.filter((entry) => entry.content !== null).length;
  return (
    <>
      <SnippetMenu {...actions}>
        <Collapsible
          open={expanded}
          onOpenChange={() => {
            reveal(false);
            onToggle();
          }}
          asChild
        >
          <Card className="group relative gap-2 rounded-lg bg-editor p-3 text-xs text-ink shadow-none ring-0 hover:ring-1 hover:ring-divider data-[state=open]:bg-selected lg:p-4 lg:text-sm">
            <CardTitle>
              <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between gap-3 text-left text-base font-semibold after:absolute after:inset-0">
                <span className="truncate">
                  {snippet.secret && (
                    <Lock aria-label="Secret" className="mr-2 inline size-4 text-mint" />
                  )}
                  {snippet.title}
                </span>
                <Badge
                  data-language={snippet.language.toLowerCase()}
                  className="max-w-2/5 rounded-full bg-mint/15 text-mint group-data-[state=open]:bg-skyline/15 group-data-[state=open]:text-skyline data-[language=bash]:bg-orange-300/15! data-[language=bash]:text-orange-300!"
                >
                  <span className="truncate">
                    {count ? count + (count === 1 ? ' file' : ' files') : snippet.language}
                  </span>
                </Badge>
              </CollapsibleTrigger>
            </CardTitle>
            {snippet.description && (
              <CardDescription className="line-clamp-2 text-xs text-subtle lg:text-sm">
                {snippet.description}
              </CardDescription>
            )}
            <CollapsibleContent className="relative">
              {snippet.secret && secretControl()}
              {(!snippet.secret || (ready && revealed)) &&
                (count ? (
                  <FilePreview
                    secret={snippet.secret}
                    snippetId={snippet.id}
                    entries={snippet.files}
                    language={snippet.language}
                  />
                ) : (
                  <CodePreview code={snippet.code} language={snippet.language} />
                ))}
            </CollapsibleContent>
            <footer className="flex items-center justify-between gap-2 text-dim">
              <time className="mr-auto" dateTime={snippet.updatedAt.toISOString()}>
                Updated {updatedLabel(now, snippet.updatedAt)}
              </time>
              {snippet.favorite && (
                <Star aria-label="Favorite" className="size-3.5 fill-current text-amber-200" />
              )}
              <SnippetOptions {...actions} />
            </footer>
          </Card>
        </Collapsible>
      </SnippetMenu>
      {sharing && (
        <ShareDialog target={{ kind: 'snippet', id: snippet.id }} close={() => setSharing(false)} />
      )}
      <DeleteSnippet
        snippetId={snippet.id}
        title={snippet.title}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </>
  );
}
