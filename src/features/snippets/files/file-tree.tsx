import { ChevronRight, FileCode2, Folder, FolderRoot } from 'lucide-react';
import { useState } from 'react';

import { Button } from '#/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '#/components/ui/collapsible';

import type { EntryMenuMode } from './entry-menu';
import type { Entry } from './tree';
import type { MoveEntry } from './use-tree-drag';

import { EntryMenu } from './entry-menu';
import { basename, parentPath } from './tree';
import { useTreeDrag } from './use-tree-drag';

type Props = {
  entries: Array<Entry>;
  selected: string;
  onSelect: (path: string) => void;
  menu: EntryMenuMode;
  onMove?: MoveEntry;
};

function groupEntries(entries: Array<Entry>) {
  const children = new Map<string, Array<Entry>>();
  for (const entry of entries) {
    const parent = parentPath(entry.path);
    const siblings = children.get(parent) ?? [];
    siblings.push(entry);
    children.set(parent, siblings);
  }
  for (const siblings of children.values()) {
    siblings.sort(
      (a, b) =>
        Number(a.content !== null) - Number(b.content !== null) || a.path.localeCompare(b.path),
    );
  }
  return children;
}

export function FileTree({ entries, selected, onSelect, onMove, menu }: Readonly<Props>) {
  const children = groupEntries(entries);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  function toggle(path: string, open: boolean) {
    setClosed((previous) => ({ ...previous, [path]: !open }));
  }
  const { drag, drop } = useTreeDrag(onMove, (path) => toggle(path, true));
  function branch(parent: string): React.ReactNode {
    return children.get(parent)?.map(({ path, content }) => {
      const folder = content === null;
      const row = (
        <EntryMenu path={path} folder={folder} mode={menu}>
          <Button
            type="button"
            title={path}
            size="sm"
            variant="ghost"
            aria-current={selected === path ? 'true' : undefined}
            className="h-7 min-w-0 flex-1 justify-start gap-1.5 rounded-sm px-1.5 text-xs font-normal text-subtle hover:bg-selected hover:text-ink active:cursor-grabbing aria-current:bg-selected aria-current:text-mint [&[draggable=true]]:cursor-grab"
            {...drag(path)}
            onClick={() => onSelect(path)}
          >
            {folder ? (
              <Folder className="size-3.5 text-skyline" />
            ) : (
              <FileCode2 className="size-3.5" />
            )}
            <span className="truncate">{basename(path)}</span>
          </Button>
        </EntryMenu>
      );
      if (!folder)
        return (
          <div key={path} className="flex pl-5">
            {row}
          </div>
        );
      return (
        <Collapsible
          key={path}
          open={closed[path] !== true}
          onOpenChange={(open) => toggle(path, open)}
        >
          <div
            {...drop(path)}
            className="flex items-center rounded-sm data-[over=true]:bg-mint/20 data-[over=true]:ring-1 data-[over=true]:ring-mint"
          >
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={'Toggle ' + path}
                className="size-5 text-dim data-[state=open]:rotate-90"
              >
                <ChevronRight className="size-3" />
              </Button>
            </CollapsibleTrigger>
            {row}
          </div>
          <CollapsibleContent className="ml-2.5 border-l border-divider pl-0.5">
            {branch(path)}
          </CollapsibleContent>
        </Collapsible>
      );
    });
  }
  return (
    <nav
      aria-label="Snippet files"
      className="flex h-full max-h-56 min-w-0 flex-col overflow-hidden border-b border-divider bg-toolbar md:max-h-none md:border-b-0"
    >
      <div
        {...drop('')}
        className="flex h-11 shrink-0 items-center border-b border-divider px-2 data-[over=true]:bg-mint/20 data-[over=true]:ring-1 data-[over=true]:ring-mint data-[over=true]:ring-inset"
      >
        <EntryMenu path="" folder mode={menu}>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="w-full justify-start text-xs"
            onClick={() => onSelect('')}
          >
            <FolderRoot className="text-skyline" />
            Root
          </Button>
        </EntryMenu>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-2 max-md:flex-auto">{branch('')}</div>
    </nav>
  );
}
