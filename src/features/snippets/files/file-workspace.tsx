import type { ReactNode } from 'react';

import { Result } from 'better-result';
import { useDefaultLayout } from 'react-resizable-panels';

import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '#/components/ui/resizable';
import { useIsMobile } from '#/hooks/use-mobile';

const layoutStorage = {
  getItem(key: string) {
    if (typeof window === 'undefined') return null;
    return Result.try(() => window.localStorage.getItem(key)).unwrapOr(null);
  },
  setItem(key: string, value: string) {
    Result.try(() => window.localStorage.setItem(key, value));
  },
};

export function FileWorkspace({
  tree,
  children,
}: Readonly<{ tree: ReactNode; children: ReactNode }>) {
  const mobile = useIsMobile();
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: 'snippetbox.file-layout',
    storage: layoutStorage,
    onlySaveAfterUserInteractions: true,
  });
  const pane = <div className="flex h-full min-w-0 flex-col">{children}</div>;
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-divider bg-editor md:h-[clamp(20rem,50vh,42rem)]">
      {mobile ? (
        <>
          {tree}
          <div className="h-[45vh] min-h-64">{pane}</div>
        </>
      ) : (
        <ResizablePanelGroup
          orientation="horizontal"
          defaultLayout={defaultLayout}
          onLayoutChanged={onLayoutChanged}
        >
          <ResizablePanel id="files" defaultSize="21rem" minSize="10rem" maxSize="65%">
            {tree}
          </ResizablePanel>
          <ResizableHandle
            withHandle
            aria-label="Resize file tree"
            className="bg-divider hover:bg-mint focus-visible:bg-mint"
          />
          <ResizablePanel id="source" minSize="35%">
            {pane}
          </ResizablePanel>
        </ResizablePanelGroup>
      )}
    </div>
  );
}
