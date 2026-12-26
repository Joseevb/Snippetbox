import { mutationOptions, useMutation } from '@tanstack/react-query';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog';
import { Button } from '#/components/ui/button';
import { removeSnippet } from '#/features/dashboard/lib/library-changes';
import { useLibraryState } from '#/features/dashboard/library-provider';

import type { Snippet } from '../schemas/snippet.schema';

import { deleteSnippet } from '../server/snippets.functions';

export function DeleteSnippet({
  snippetId,
  title,
  open,
  onOpenChange,
}: Readonly<{
  snippetId: Snippet['id'];
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}>) {
  const [{ user }, setLibrary] = useLibraryState();
  const mutation = useMutation(
    mutationOptions({
      mutationFn: async () => {
        if (user) await deleteSnippet({ data: { id: snippetId } });
      },
      onSuccess: () => setLibrary((state) => removeSnippet(state, snippetId)),
    }),
  );
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!mutation.isPending) {
          mutation.reset();
          onOpenChange(next);
        }
      }}
    >
      <AlertDialogContent className="dark border-divider bg-library text-ink">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete snippet?</AlertDialogTitle>
          <AlertDialogDescription className="break-words text-subtle">
            “{title}” will be deleted from your library and all collections. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {mutation.isError && <p role="alert">Could not delete the snippet. Please retry.</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Delete snippet
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
