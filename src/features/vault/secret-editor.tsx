import { useState } from 'react';

import type { EditorProps } from '#/features/snippets/components/snippet-form';

import { Checkbox } from '#/components/ui/checkbox';
import { SnippetForm } from '#/features/snippets/components/snippet-form';

import { VaultControls, useVault } from './vault-provider';

export function SecretEditor({ collection, snippet }: Readonly<EditorProps>) {
  const [confirmed, confirm] = useState(!!snippet);
  const { session, contents } = useVault();
  const fields = snippet ? contents[snippet.id] : undefined;
  return (
    <>
      <section className="mb-5 grid gap-3 rounded-xl border border-divider bg-editor p-4 text-sm">
        <strong className="text-mint">Secret snippet · Permanent</strong>
        <p>
          Only your signed-in account can access this encrypted snippet. If you permanently lose
          account access or lose both your vault password and recovery key, the contents are lost.
          Collection names and activity remain visible.
        </p>
        <p>
          Locks after five minutes of inactivity. Locking discards unsaved edits. Saves already sent
          to the server can still finish.
        </p>
        {!confirmed && (
          <label className="flex items-center gap-2">
            <Checkbox onCheckedChange={(v) => confirm(v === true)} />I understand the risk of
            permanent loss
          </label>
        )}
        {confirmed && <VaultControls />}
      </section>
      {confirmed &&
        session &&
        (!snippet || fields ? (
          <SnippetForm
            secure
            collection={collection}
            {...(snippet ? { snippet: { ...snippet, ...fields } } : {})}
          />
        ) : (
          <p role="status">
            {fields === null
              ? 'Unable to decrypt this snippet. Lock and retry.'
              : 'Opening secret…'}
          </p>
        ))}
    </>
  );
}
