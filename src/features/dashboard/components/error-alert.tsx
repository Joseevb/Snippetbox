import { X } from 'lucide-react';

import { Alert, AlertDescription } from '#/components/ui/alert';
import { Button } from '#/components/ui/button';

export function ErrorAlert({
  message,
  onDismiss,
}: Readonly<{ message: string; onDismiss: () => void }>) {
  if (!message) return null;
  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
      <Button variant="ghost" size="icon-xs" aria-label="Dismiss error" onClick={onDismiss}>
        <X />
      </Button>
    </Alert>
  );
}
