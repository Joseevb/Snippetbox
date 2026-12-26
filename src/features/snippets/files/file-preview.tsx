import { useState } from 'react';

import { CodeThemePicker } from '#/components/code-theme-picker';
import { CodeBlockCopyButton } from '#/components/ui/code-block';
import { CodePreview } from '#/features/dashboard/components/code-preview';

import type { Entry } from './tree';

import { FileTree } from './file-tree';
import { FileWorkspace } from './file-workspace';
import { languageOf } from './tree';

export function FilePreview({
  readOnly = false,
  secret,
  snippetId,
  entries,
  language,
}: Readonly<{
  readOnly?: boolean;
  secret: boolean;
  snippetId: string;
  entries: Array<Entry>;
  language: string;
}>) {
  const [selected, setSelected] = useState(
    () => entries.find((item) => item.content !== null)?.path ?? '',
  );
  const item = entries.find((entry) => entry.path === selected);
  return (
    <FileWorkspace
      tree={
        <FileTree
          menu={readOnly ? null : { snippetId, secret }}
          entries={entries}
          selected={selected}
          onSelect={setSelected}
        />
      }
    >
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-divider bg-toolbar px-3">
        <p title={selected} className="mr-auto truncate font-mono text-xs">
          {selected || 'Root'}
        </p>
        <CodeThemePicker />
        {item && item.content !== null && <CodeBlockCopyButton value={item.content} />}
      </div>
      {item && item.content !== null ? (
        <CodePreview
          key={selected}
          code={item.content}
          language={languageOf(selected, language)}
          expanded
        />
      ) : (
        <p className="p-4 text-subtle">Select a file to preview and copy its contents.</p>
      )}
    </FileWorkspace>
  );
}
