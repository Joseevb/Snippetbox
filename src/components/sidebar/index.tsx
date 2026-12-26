import type { ComponentProps, ElementType, ReactNode } from 'react';

import { Collapsible } from 'radix-ui';
import { Fragment, cloneElement, createElement, isValidElement } from 'react';

import * as Ui from '#/components/ui/sidebar.tsx';

const components = {
  header: Ui.SidebarHeader,
  content: Ui.SidebarContent,
  footer: Ui.SidebarFooter,
  separator: Ui.SidebarSeparator,
  input: Ui.SidebarInput,
  trigger: Ui.SidebarTrigger,
  rail: Ui.SidebarRail,
  group: Ui.SidebarGroup,
  groupLabel: Ui.SidebarGroupLabel,
  groupAction: Ui.SidebarGroupAction,
  groupContent: Ui.SidebarGroupContent,
  menu: Ui.SidebarMenu,
  menuItem: Ui.SidebarMenuItem,
  menuButton: Ui.SidebarMenuButton,
  menuAction: Ui.SidebarMenuAction,
  menuBadge: Ui.SidebarMenuBadge,
  menuSkeleton: Ui.SidebarMenuSkeleton,
  menuSub: Ui.SidebarMenuSub,
  menuSubItem: Ui.SidebarMenuSubItem,
  menuSubButton: Ui.SidebarMenuSubButton,
  collapsible: Collapsible.Root,
  collapsibleTrigger: Collapsible.Trigger,
  collapsibleContent: Collapsible.Content,
};

type Components = typeof components;
type Leaf = 'input' | 'separator' | 'rail' | 'trigger' | 'menuSkeleton';
type PropsOf<T extends ElementType> = Omit<
  ComponentProps<T>,
  'children' | 'key' | 'dangerouslySetInnerHTML'
>;

type SidebarPart = {
  [K in keyof Components]: {
    type: K;
    props?: PropsOf<Components[K]>;
  } & (K extends Leaf
    ? {}
    : {
        icon?: ReactNode;
        label?: ReactNode;
        items?: ReadonlyArray<SidebarNode>;
      });
}[keyof Components];

export type SidebarNode = { id: string } & (SidebarPart | { type: 'custom'; content: ReactNode });

export interface SidebarConfig {
  props?: PropsOf<typeof Ui.Sidebar>;
  items: ReadonlyArray<SidebarNode>;
}

export function createSidebarConfig(config: SidebarConfig): SidebarConfig {
  return config;
}

function renderNode(node: SidebarNode): ReactNode {
  if (node.type === 'custom') {
    return isValidElement(node.content) ? (
      cloneElement(node.content, { key: node.id })
    ) : (
      <Fragment key={node.id}>{node.content}</Fragment>
    );
  }

  const Component: ElementType = components[node.type];
  const children: Array<ReactNode> = [];
  if ('icon' in node) children.push(node.icon);
  if ('label' in node) children.push(<span key="label">{node.label}</span>);
  if ('items' in node) children.push(...node.items.map(renderNode));

  // Radix asChild needs a single element, even when it came from an array.
  return createElement(Component, { ...node.props, key: node.id }, ...children);
}

export function Sidebar({ config }: Readonly<{ config: SidebarConfig }>) {
  return <Ui.Sidebar {...config.props}>{config.items.map(renderNode)}</Ui.Sidebar>;
}
