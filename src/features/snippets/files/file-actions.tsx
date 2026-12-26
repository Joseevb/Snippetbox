import { FilePlus2, FolderPlus, FolderUp, Upload } from 'lucide-react';
import { useRef } from 'react';

import { CodeThemePicker } from '#/components/code-theme-picker';
import { Button } from '#/components/ui/button';
import { Input } from '#/components/ui/input';

type Props = {
  onAdd: (kind: 'file' | 'folder') => void;
  onUpload: (files: Array<File>) => void;
  busy: boolean;
};
export function FileActions({ onAdd, onUpload, busy }: Readonly<Props>) {
  const files = useRef<HTMLInputElement>(null);
  const directory = useRef<HTMLInputElement>(null);
  function upload(input: HTMLInputElement) {
    if (input.files?.length) onUpload(Array.from(input.files));
    input.value = '';
  }
  return (
    <fieldset disabled={busy} className="flex min-w-0 flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" onClick={() => onAdd('file')}>
        <FilePlus2 />
        New file
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={() => onAdd('folder')}>
        <FolderPlus />
        New folder
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={() => files.current?.click()}>
        <Upload />
        Upload files
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={() => directory.current?.click()}>
        <FolderUp />
        Upload folder
      </Button>
      <CodeThemePicker />
      <Input
        ref={files}
        type="file"
        aria-label="Choose files"
        multiple
        className="hidden"
        onChange={(event) => upload(event.currentTarget)}
      />
      <Input
        ref={directory}
        type="file"
        aria-label="Choose folder"
        multiple
        {...{ webkitdirectory: '' }}
        className="hidden"
        onChange={(event) => upload(event.currentTarget)}
      />
    </fieldset>
  );
}
