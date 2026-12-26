import { Folder } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { SidebarProvider } from '#/components/ui/sidebar.tsx';

import type { SidebarConfig } from './index.tsx';

import { Sidebar, createSidebarConfig } from './index.tsx';

function render(items: SidebarConfig['items']) {
  const config = createSidebarConfig({ props: { collapsible: 'none' }, items });
  return renderToStaticMarkup(
    <SidebarProvider>
      <Sidebar config={config} />
    </SidebarProvider>,
  );
}

it('preserves section order and forwards props through a custom link', () => {
  const html = render([
    { id: 'title', type: 'header', label: 'Workspace' },
    { id: 'line', type: 'separator' },
    {
      id: 'body',
      type: 'content',
      items: [
        {
          id: 'home',
          type: 'menuButton',
          props: { asChild: true, isActive: true },
          items: [{ id: 'link', type: 'custom', content: <a href="/home">Home</a> }],
        },
      ],
    },
    { id: 'account', type: 'footer', label: 'Account' },
  ]);
  expect(html).toMatch(
    /Workspace.*sidebar-separator.*<a [^>]*data-active="true"[^>]*>Home<\/a>.*Account/s,
  );
  expect(html).toContain('href="/home"');
});

it('composes a collapsible with a single menu button trigger', () => {
  const html = render([
    {
      id: 'projects',
      type: 'collapsible',
      props: { defaultOpen: true },
      items: [
        {
          id: 'toggle',
          type: 'collapsibleTrigger',
          props: { asChild: true },
          items: [{ id: 'button', type: 'menuButton', icon: <Folder />, label: 'Projects' }],
        },
        {
          id: 'panel',
          type: 'collapsibleContent',
          items: [{ id: 'search', type: 'input', props: { placeholder: 'Search' } }],
        },
      ],
    },
  ]);
  expect(html).toMatch(
    /<button [^>]*aria-expanded="true"[^>]*><svg.*<span>Projects<\/span><\/button>/s,
  );
  expect(html).toContain('placeholder="Search"');
});
