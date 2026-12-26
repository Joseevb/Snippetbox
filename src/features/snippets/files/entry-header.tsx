import { Pencil, Trash2 } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '#/components/ui/alert-dialog';
import { Button } from '#/components/ui/button';

type Props = {
  removing: boolean;
  onRemovingChange: (open: boolean) => void;
  path: string;
  onRename: () => void;
  onRemove: () => void;
};
export function EntryHeader({
  removing,
  onRemovingChange,
  path,
  onRename,
  onRemove,
}: Readonly<Props>) {
  return (
    <div className="flex h-11 shrink-0 items-center gap-1 border-b border-divider bg-toolbar px-3">
      <span className="mr-auto truncate font-mono text-xs" title={path}>
        {path || 'Root'}
      </span>
      {path && (
        <>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            title="Rename or move"
            aria-label="Rename or move"
            onClick={onRename}
          >
            <Pencil />
          </Button>
          <AlertDialog open={removing} onOpenChange={onRemovingChange}>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Remove from snippet"
                title="Remove from snippet"
              >
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="dark bg-library text-ink">
              <AlertDialogHeader>
                <AlertDialogTitle>Remove from snippet?</AlertDialogTitle>
                <AlertDialogDescription className="break-all">
                  This removes {path} and everything inside it from this draft.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={onRemove}>Remove</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  );
}
