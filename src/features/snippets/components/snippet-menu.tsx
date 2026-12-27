import type { ReactNode } from 'react';

import { Link } from '@tanstack/react-router';
import { Result } from 'better-result';
import { Ellipsis, Pencil, Share2, Star, StarOff, Terminal, Trash2 } from 'lucide-react';
import * as z from 'zod';

import { Button } from '#/components/ui/button';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '#/components/ui/context-menu';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu';
import { MembershipMenu } from '#/features/snippet-collections/components/membership-menu';

import type { Snippet } from '../schemas/snippet.schema';

type Actions = {
  onShare: (() => void) | undefined;
  snippet: Snippet;
  busy: boolean;
  onFavorite: () => void;
  onDelete: () => void;
};
const menuClass = 'dark w-52 border-divider bg-library text-ink';

function SnippetActions({
  snippet,
  busy,
  onFavorite,
  onShare,
  onDelete,
  context,
}: Readonly<Actions & { context: boolean }>) {
  const Group = context ? ContextMenuGroup : DropdownMenuGroup;
  const Item = context ? ContextMenuItem : DropdownMenuItem;
  const Separator = context ? ContextMenuSeparator : DropdownMenuSeparator;
  return (
    <>
      <Group>
        <Item asChild>
          <Link to="/snippets/$snippetId/edit" params={{ snippetId: snippet.id }}>
            <Pencil />
            Edit snippet
          </Link>
        </Item>
        <Item onSelect={onFavorite} disabled={busy}>
          {snippet.favorite ? (
            <>
              <StarOff />
              Remove from favorites
            </>
          ) : (
            <>
              <Star />
              Add to favorites
            </>
          )}
        </Item>
        {onShare && (
          <Item onSelect={onShare}>
            <Share2 />
            Share link
          </Item>
        )}
        {onShare && z.uuid().safeParse(snippet.id).success && (
          <Item
            onSelect={async () => {
              const command = 'snippetbox clone ' + snippet.id;
              const copied = await Result.tryPromise(() => navigator.clipboard.writeText(command));
              if (copied.isErr()) window.prompt('Copy CLI command', command);
            }}
          >
            <Terminal />
            Copy CLI command
          </Item>
        )}
        <MembershipMenu snippetId={snippet.id} context={context} />
      </Group>
      <Separator />
      <Group>
        <Item variant="destructive" onSelect={onDelete}>
          <Trash2 />
          Delete snippet
        </Item>
      </Group>
    </>
  );
}

export function SnippetMenu({ children, ...actions }: Readonly<Actions & { children: ReactNode }>) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild className="select-text">
        <div className="min-w-0">{children}</div>
      </ContextMenuTrigger>
      <ContextMenuContent className={menuClass}>
        <SnippetActions {...actions} context />
      </ContextMenuContent>
    </ContextMenu>
  );
}
export function SnippetOptions(actions: Readonly<Actions>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          className="relative text-subtle"
          variant="ghost"
          size="icon-sm"
          aria-label={'Actions for ' + actions.snippet.title}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={menuClass}>
        <SnippetActions {...actions} context={false} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
