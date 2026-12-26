import { useState } from 'react';

import { FieldShell, useFieldState } from '#/components/form/fields/field-shell';
import { FieldLabel } from '#/components/ui/field';

import type { Action } from './path-input';
import type { Entry } from './tree';

import { CodeEditor } from '../components/code-editor';
import { EntryHeader } from './entry-header';
import { FileActions } from './file-actions';
import { FileTree } from './file-tree';
import { FileWorkspace } from './file-workspace';
import { PathInput } from './path-input';
import { addEntries, basename, inside, joinPath, languageOf, moveEntry, parentPath } from './tree';
import { readFiles } from './upload';

export function FilesField({
  language,
  secure,
  initialPath,
  onPending,
}: Readonly<{
  secure: boolean;
  initialPath: string | undefined;
  language: string;
  onPending: (pending: boolean) => void;
}>) {
  const { field, errors, invalid } = useFieldState<Array<Entry>>();
  const entries = field.state.value;
  const [selected, select] = useState(
    () =>
      entries.find((entry) => entry.path === initialPath)?.path ??
      entries.find((entry) => entry.content !== null)?.path ??
      '',
  );
  const [action, setAction] = useState<Action | null>(null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const item = entries.find((entry) => entry.path === selected);
  const folder = item?.content === null ? selected : parentPath(selected);
  function start(next: Action | null) {
    setNotice('');
    setAction(next);
    onPending(Boolean(next));
  }
  function apply(result: ReturnType<typeof addEntries>, path: string) {
    if (!result.success) {
      setNotice(result.error.issues[0]?.message ?? 'Invalid path');
      return false;
    }
    field.handleChange(result.data);
    select(path);
    start(null);
    return true;
  }
  function add(incoming: Array<Entry>, nameDraft = false) {
    const code = field.form.getFieldValue('code');
    const draft = typeof code === 'string' && code.length > 0;
    const first = incoming[0];
    if (!first) return;
    if (draft && nameDraft) first.content = code;
    if (draft && !nameDraft) {
      let name = 'untitled';
      while (incoming.some((entry) => inside(entry.path, name))) name += '-1';
      incoming.push({ path: name, content: code });
    }
    if (apply(addEntries(entries, incoming), first.path) && draft)
      field.form.setFieldValue('code', '');
  }
  async function upload(files: Array<File>) {
    start(null);
    onPending(true);
    setBusy(true);
    const result = await readFiles(
      files,
      folder,
      secure
        ? () =>
            globalThis.confirm(
              'Include environment and private key files in this encrypted snippet? Cancel to skip these files.',
            )
        : undefined,
    );
    setBusy(false);
    onPending(false);
    if (result.isErr()) {
      setNotice(result.error);
      return;
    }
    const { entries: incoming, skipped } = result.value;
    add(incoming);
    if (skipped) setNotice((previous) => previous || `Skipped ${skipped} excluded files.`);
  }
  function applyPath(path: string) {
    if (action === 'rename') apply(moveEntry(entries, selected, path), path);
    else add([{ path, content: action === 'folder' ? null : '' }], action === 'file');
  }
  function move(source: string, destination: string) {
    if (inside(destination, source)) {
      setNotice('A folder cannot be moved into itself or a descendant.');
      return false;
    }
    const target = joinPath(destination, basename(source));
    if (target === source) return false;
    const next = inside(selected, source) ? target + selected.slice(source.length) : target;
    return apply(moveEntry(entries, source, target), next);
  }
  function remove() {
    field.handleChange(entries.filter((entry) => !inside(entry.path, selected)));
    select(parentPath(selected));
    start(null);
  }
  return (
    <FieldShell name="files" errors={errors} invalid={invalid}>
      <div className="flex flex-col gap-3">
        <FileActions onAdd={start} onUpload={upload} busy={busy} />
        <p className="text-xs text-subtle">
          Add to <span className="break-all">{folder || 'root'}</span> · UTF-8 text · 500 entries ·
          2 MB. Drag entries onto a folder or Root to move them. Review files for secrets before
          saving.
        </p>
        {busy && <p role="status">Reading files…</p>}
        {action && (
          <PathInput
            key={action + selected}
            action={action}
            initial={action === 'rename' ? selected : folder && folder + '/'}
            onApply={applyPath}
            onCancel={() => start(null)}
          />
        )}
        {notice && (
          <p role="alert" className="text-sm text-amber-300">
            {notice}
          </p>
        )}
        {entries.length > 0 && (
          <fieldset disabled={busy} className="min-w-0">
            <FileWorkspace
              tree={
                <FileTree
                  menu={{
                    act: (path, command) => {
                      select(path);
                      if (command === 'remove') {
                        start(null);
                        setRemoving(true);
                      } else start(command);
                    },
                  }}
                  onMove={move}
                  entries={entries}
                  selected={selected}
                  onSelect={(path) => {
                    start(null);
                    select(path);
                  }}
                />
              }
            >
              <EntryHeader
                removing={removing}
                onRemovingChange={setRemoving}
                path={selected}
                onRename={() => start('rename')}
                onRemove={remove}
              />
              {item && item.content !== null ? (
                <>
                  <FieldLabel htmlFor="file-contents" className="sr-only">
                    File contents
                  </FieldLabel>
                  <CodeEditor
                    embedded
                    key={selected}
                    id="file-contents"
                    language={languageOf(selected, language)}
                    code={item.content}
                    onBlur={field.handleBlur}
                    onChange={(content) =>
                      field.handleChange(
                        entries.map((entry) =>
                          entry.path === selected ? { ...entry, content } : entry,
                        ),
                      )
                    }
                  />
                </>
              ) : (
                <p className="p-6 text-sm text-subtle">
                  Create or upload files here, or select a file to edit.
                </p>
              )}
            </FileWorkspace>
          </fieldset>
        )}
      </div>
    </FieldShell>
  );
}
