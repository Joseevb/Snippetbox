import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';

import { useSidebar } from '#/components/ui/sidebar';

import type { Library, Panel } from '../types';

import { useLibrary } from './use-library';
import { useLibraryView } from './use-library-view';
import { useShortcuts } from './use-shortcuts';

export function useDashboard(library: Library) {
  const content = useRef<HTMLElement>(null);
  const data = useLibrary();
  const view = useLibraryView(library);
  const { openMobile, setOpenMobile } = useSidebar();
  const [panel, setPanel] = useState<Panel | null>(null);
  const navigate = useNavigate();
  function create() {
    setOpenMobile(false);
    const collection = library.collections.find((c) => c.id === view.selected)?.id;
    return navigate({ to: '/snippets/new', search: { collection } });
  }
  const input = useShortcuts(!!panel || openMobile, create);
  function filter(value: string) {
    view.filter(value);
    content.current?.scrollTo(0, 0);
  }
  function select(id: string) {
    content.current?.scrollTo(0, 0);
    view.select(id);
    setOpenMobile(false);
  }
  function openPanel(next: Panel) {
    setOpenMobile(false);
    setPanel(next);
  }
  function close() {
    setPanel(null);
    data.dismiss();
  }
  function show(id: string) {
    view.expand(id);
    data.view(id);
  }

  function toggle(id: string) {
    if (view.active === id) view.expand(null);
    else show(id);
  }
  function openRecent(id: string) {
    select('all');
    show(id);
    close();
  }
  return {
    data,
    view,
    openPanel,
    content,
    filter,
    panel,
    input,
    select,
    close,
    toggle,
    openRecent,
    create,
  };
}
