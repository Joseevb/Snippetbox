import { Result } from 'better-result';
import { useEffect, useState } from 'react';

import { Button } from '#/components/ui/button';
import { readLibrary, storageKey } from '#/features/dashboard/lib/browser-library';

import { importSchema } from '../schemas/import.schema';
import { importLibrary } from '../server/import.functions';

export function BrowserImport({ userId }: Readonly<{ userId: string }>) {
  const [content, setContent] = useState<ReturnType<typeof importSchema.parse>>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const result = Result.try(() =>
      importSchema.parse(readLibrary(localStorage.getItem(storageKey))),
    );
    if (result.isErr()) {
      setMessage('The library in this browser could not be read.');
      return;
    }
    if (result.value.snippets.length || result.value.collections.length) setContent(result.value);
  }, []);
  async function copy() {
    if (!content) return;
    setBusy(true);
    const result = await Result.tryPromise(() =>
      importLibrary({ data: { ...content, expectedUserId: userId } }),
    );
    setBusy(false);
    if (result.isErr()) {
      setMessage('Import failed. Refresh the page and check your account before trying again.');
      return;
    }
    setMessage(
      `Import complete. Added ${result.value.added} new snippets. Your browser copies are unchanged.`,
    );
    setContent(undefined);
  }
  if (!content && !message) return null;
  return (
    <div className="grid justify-items-start gap-3 rounded-xl border border-divider bg-selected p-5 text-sm">
      <h2 className="font-semibold">Browser library</h2>
      {content && (
        <>
          <p>
            Copy {content.snippets.length} snippets and {content.collections.length} collections
            into your account. Matching snippets are skipped and collections with the same name are
            merged. Local copies stay on this device.
          </p>
          <Button variant="outline" disabled={busy} onClick={copy}>
            {busy ? 'Importing…' : 'Import browser library'}
          </Button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
