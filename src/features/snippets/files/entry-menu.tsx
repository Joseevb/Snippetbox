import type { ReactElement } from 'react';

import { Link } from '@tanstack/react-router';
import { FilePlus2, FolderPlus, Pencil, Trash2 } from 'lucide-react';

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '#/components/ui/context-menu';

import type { Action } from './path-input';

export type EntryMenuMode =
  | null
  | { snippetId: string; secret: boolean }
  | { act: (path: string, action: Action | 'remove') => void };
type Props = { children: ReactElement; path: string; folder: boolean; mode: EntryMenuMode };
export function EntryMenu({ children, path, folder, mode }: Readonly<Props>) {
  if (!mode) return children;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild onContextMenu={(event) => event.stopPropagation()}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className="dark w-48 bg-library text-ink">
        {'snippetId' in mode ? (
          <ContextMenuGroup>
            <ContextMenuItem asChild>
              <Link
                to="/snippets/$snippetId/edit"
                params={{ snippetId: mode.snippetId }}
                search={{ path: mode.secret ? undefined : path }}
              >
                <Pencil />
                {mode.secret ? 'Edit snippet' : folder ? 'Edit folder' : 'Edit file'}
              </Link>
            </ContextMenuItem>
          </ContextMenuGroup>
        ) : (
          <>
            <ContextMenuGroup>
              {folder && (
                <>
                  <ContextMenuItem onSelect={() => mode.act(path, 'file')}>
                    <FilePlus2 />
                    New file
                  </ContextMenuItem>
                  <ContextMenuItem onSelect={() => mode.act(path, 'folder')}>
                    <FolderPlus />
                    New folder
                  </ContextMenuItem>
                </>
              )}
              {path && (
                <ContextMenuItem onSelect={() => mode.act(path, 'rename')}>
                  <Pencil />
                  Rename or move
                </ContextMenuItem>
              )}
            </ContextMenuGroup>
            {path && (
              <>
                <ContextMenuSeparator />
                <ContextMenuGroup>
                  <ContextMenuItem variant="destructive" onSelect={() => mode.act(path, 'remove')}>
                    <Trash2 />
                    Remove {folder ? 'folder' : 'file'}
                  </ContextMenuItem>
                </ContextMenuGroup>
              </>
            )}
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
