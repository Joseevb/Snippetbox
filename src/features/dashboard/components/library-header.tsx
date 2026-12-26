import { CodeXml, PanelLeftOpen, Plus } from 'lucide-react';

import { Button } from '#/components/ui/button';
import { Kbd } from '#/components/ui/kbd';
import { SidebarTrigger, useSidebar } from '#/components/ui/sidebar';

interface HeaderProps {
  onHome: () => void;
  onCreate: () => void;
}

export function LibraryHeader({ onHome, onCreate }: Readonly<HeaderProps>) {
  const { isMobile, state, toggleSidebar } = useSidebar();
  const collapsed = !isMobile && state === 'collapsed';
  return (
    <>
      <div className="flex h-11 items-center justify-between group-data-[collapsible=icon]:justify-center">
        {collapsed ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Expand sidebar"
            title="Expand sidebar"
            onClick={toggleSidebar}
            className="group/logo relative"
          >
            <CodeXml className="size-7 rounded-lg bg-mint p-1.5 text-editor group-hover/logo:opacity-0 group-focus-visible/logo:opacity-0" />
            <PanelLeftOpen className="absolute size-5 opacity-0 group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100" />
          </Button>
        ) : (
          <>
            <Button
              variant="ghost"
              className="gap-2.5 px-0 text-base font-semibold hover:bg-transparent dark:hover:bg-transparent"
              onClick={onHome}
            >
              <CodeXml className="size-7 rounded-lg bg-mint p-1.5 text-editor" />
              snippetbox
            </Button>
            <SidebarTrigger
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="text-subtle"
            />
          </>
        )}
      </div>
      <Button
        onClick={onCreate}
        aria-label="New snippet"
        title="New snippet"
        className="mt-2 h-10 w-full justify-start gap-2 rounded-xl bg-mint px-3 text-editor group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 hover:bg-mint/90"
      >
        <Plus />
        <span className="group-data-[collapsible=icon]:hidden">New snippet</span>
        <Kbd className="ml-auto bg-black/10 text-editor/75 group-data-[collapsible=icon]:hidden">
          ⌘ K
        </Kbd>
      </Button>
    </>
  );
}
