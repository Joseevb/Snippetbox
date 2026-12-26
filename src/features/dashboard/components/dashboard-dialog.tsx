import type { ReactNode } from 'react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '#/components/ui/dialog';

import type { Panel } from '../types';

const titles = { collection: 'New collection', activity: 'Recent activity' };
export function DashboardDialog({
  panel,
  onClose,
  children,
}: Readonly<{ panel: Panel | null; onClose: () => void; children: ReactNode }>) {
  return (
    <Dialog
      open={panel !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        onEscapeKeyDown={(event) => {
          if (document.activeElement?.matches('[role="combobox"][aria-expanded="true"]'))
            event.preventDefault();
        }}
        className="dark border-divider bg-library text-ink"
      >
        <DialogTitle>{panel && titles[panel]}</DialogTitle>
        <DialogDescription className="sr-only">Snippetbox library</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
