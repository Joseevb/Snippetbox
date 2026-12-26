import type { ReactNode } from 'react';

import { Clock3, FolderClosed, FolderPlus, Inbox, Lock, Star } from 'lucide-react';

import type { SidebarNode } from './sidebar';

import { Sidebar, createSidebarConfig } from './sidebar';

interface SidebarProps {
  header: ReactNode;
  footer: ReactNode;
  collections: ReadonlyArray<{ id: string; title: string }>;
  counts: { secrets: number; all: number; favorites: number; recent: number };
  selected: string;
  onCreateCollection: () => void;
  onSelect: (id: string) => void;
}

function section(label: string, items: Array<SidebarNode>): SidebarNode {
  return {
    id: label,
    type: 'group',
    props: { className: 'px-2 py-1' },
    items: [
      {
        id: 'label',
        type: 'groupLabel',
        props: {
          className: 'h-auto mb-2 px-3 text-dim text-[11px] tracking-wide font-semibold uppercase',
        },
        label,
      },
      { id: 'items', type: 'menu', items },
    ],
  };
}

export function AppSidebar({
  header,
  footer,
  collections,
  counts,
  selected,
  onCreateCollection,
  onSelect,
}: Readonly<SidebarProps>) {
  function entry(id: string, label: string, icon: ReactNode, count?: number): SidebarNode {
    return {
      id,
      type: 'menuItem',
      items: [
        {
          id: 'button',
          type: 'menuButton',
          label,
          icon,
          props: {
            className:
              'h-10 gap-3 rounded-lg px-3 text-sm text-ink hover:bg-selected/60 hover:text-ink data-active:bg-selected data-active:text-ink [&>svg]:size-4',
            isActive: selected === id,
            onClick: () => onSelect(id),
            title: label,
            tooltip: label,
          },
        },
        ...(count === undefined
          ? []
          : [
              {
                id: 'count',
                type: 'menuBadge' as const,
                props: { className: 'right-2 px-0 text-dim peer-data-active/menu-button:text-dim' },
                label: count,
              },
            ]),
      ],
    };
  }
  const config = createSidebarConfig({
    props: { collapsible: 'icon', variant: 'inset', className: '[--sidebar:var(--color-toolbar)]' },
    items: [
      {
        id: 'header',
        type: 'header',
        props: { className: 'bg-toolbar text-ink px-4 group-data-[collapsible=icon]:px-2' },
        items: [{ id: 'brand', type: 'custom', content: header }],
      },
      {
        id: 'navigation',
        type: 'content',
        props: { className: 'bg-toolbar text-ink pt-4 gap-3' },
        items: [
          section('Library', [
            entry('all', 'All snippets', <Inbox />, counts.all),
            entry('favorites', 'Favorites', <Star />, counts.favorites),
            entry('secrets', 'Secrets', <Lock />, counts.secrets),
            entry('recent', 'Recently viewed', <Clock3 />, counts.recent),
          ]),
          { id: 'divider', type: 'separator', props: { className: 'mx-4 w-auto bg-divider' } },
          section('Collections', [
            ...collections.map(({ id, title }) =>
              entry(id, title, <FolderClosed className="text-skyline" />),
            ),
            {
              id: 'create',
              type: 'menuItem',
              items: [
                {
                  id: 'add',
                  type: 'menuButton',
                  props: {
                    onClick: onCreateCollection,
                    tooltip: 'New collection',
                    className: 'h-10 gap-3 px-3 text-subtle hover:text-mint hover:bg-selected',
                  },
                  icon: <FolderPlus />,
                  label: 'New collection',
                },
              ],
            },
          ]),
        ],
      },
      {
        id: 'footer',
        type: 'footer',
        props: { className: 'bg-toolbar text-ink' },
        items: [{ id: 'actions', type: 'custom', content: footer }],
      },
    ],
  });
  return <Sidebar config={config} />;
}
