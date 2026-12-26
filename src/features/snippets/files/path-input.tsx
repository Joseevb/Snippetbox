import { useState } from 'react';

import { Button } from '#/components/ui/button';
import { Field, FieldLabel } from '#/components/ui/field';
import { Input } from '#/components/ui/input';

export type Action = 'file' | 'folder' | 'rename';

type Props = {
  action: Action;
  initial: string;
  onApply: (path: string) => void;
  onCancel: () => void;
};
export function PathInput({ action, initial, onApply, onCancel }: Readonly<Props>) {
  const [path, setPath] = useState(initial);
  const label = action === 'rename' ? 'Rename or move' : 'New ' + action + ' path';
  return (
    <Field className="gap-2">
      <FieldLabel htmlFor="entry-path">{label}</FieldLabel>
      <div className="flex flex-wrap gap-2">
        <Input
          maxLength={1024}
          autoFocus
          id="entry-path"
          className="min-w-40 flex-1"
          value={path}
          placeholder="e.g. form/fields/input.tsx"
          onChange={(event) => setPath(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === 'Escape') {
              event.preventDefault();
              if (event.key === 'Escape') onCancel();
              else onApply(path);
            }
          }}
        />
        <Button type="button" disabled={!path} onClick={() => onApply(path)}>
          {action === 'rename' ? 'Apply' : 'Add ' + action}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Dismiss
        </Button>
      </div>
    </Field>
  );
}
