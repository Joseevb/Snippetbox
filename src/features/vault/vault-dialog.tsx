import { Result } from 'better-result';
import { useEffect, useState } from 'react';

import { Button } from '#/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '#/components/ui/dialog';
import { Input } from '#/components/ui/input';

import type { PendingAccess, Session, VaultRecord } from './access';

import { accessVault, commitVault } from './access';
import { readVault } from './server/vault.functions';

type Props = {
  userId: string;
  session: Session | null;
  close: () => void;
  accept: (session: Session) => void;
};
export function VaultDialog({ userId, session, close, accept }: Readonly<Props>) {
  const [record, setRecord] = useState<VaultRecord>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recover, setRecover] = useState(false);
  const [saved, setSaved] = useState<PendingAccess | null>(null);
  useEffect(() => {
    Result.tryPromise(() => readVault({ data: { userId } })).then((result) => {
      if (result.isErr()) setError('Cannot load vault. Check your session and try again.');
      else setRecord(result.value);
    });
  }, [userId]);
  const update = !record || !!session || recover;
  let title = 'Unlock vault';
  if (record === null) title = 'Create vault';
  else if (session || recover) title = 'Change vault password';
  async function finish(pending: PendingAccess) {
    setBusy(true);
    const result = await Result.tryPromise(() => commitVault(userId, pending));
    setBusy(false);
    if (result.isErr()) {
      setSaved(null);
      setError('Could not confirm the change. Reopen the vault and verify your credentials.');
    } else accept(result.value);
  }
  async function submit(data: FormData) {
    if (record === undefined || busy) return;
    if (update && data.get('password') !== data.get('confirm')) {
      setError('Passwords must match.');
      return;
    }
    setError('');
    setBusy(true);
    const result = await Result.tryPromise(() =>
      accessVault(userId, record, data, !!session, recover),
    );
    setBusy(false);
    if (result.isErr())
      setError('Vault unavailable. Check your credentials and session, then retry.');
    else if (result.value.recovery) setSaved(result.value);
    else await finish(result.value);
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent showCloseButton={!busy} className="dark bg-library text-ink">
        <DialogTitle>{saved ? 'Save your recovery key' : title}</DialogTitle>
        <DialogDescription>
          {saved
            ? 'This key appears only once. Store it separately in a safe place. Confirm to activate it and replace any previous recovery key.'
            : 'Use a separate vault password. Losing account access or both unlock credentials permanently locks your secrets. Locking discards unsaved secret edits.'}
        </DialogDescription>
        {saved ? (
          <>
            <code className="rounded bg-editor p-3 break-all select-all">{saved.recovery}</code>
            <Button disabled={busy} onClick={() => finish(saved)}>
              I saved my recovery key
            </Button>
          </>
        ) : (
          record !== undefined && (
            <form
              key={String(recover)}
              className="grid gap-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                submit(new FormData(e.currentTarget));
              }}
            >
              {record && (
                <label>
                  {recover ? 'Recovery key' : 'Vault password'}
                  <Input required name="credential" type="password" autoComplete="off" />
                </label>
              )}
              {update && (
                <>
                  <label>
                    New vault password (12+ characters)
                    <Input
                      required
                      minLength={12}
                      name="password"
                      type="password"
                      autoComplete="new-password"
                    />
                  </label>
                  <label>
                    Confirm vault password
                    <Input required name="confirm" type="password" autoComplete="new-password" />
                  </label>
                  <label>
                    <input type="checkbox" name="backup" defaultChecked /> Generate a recovery key
                  </label>
                  {record && <p>Saving invalidates the previous recovery key.</p>}
                </>
              )}
              <label>
                <input type="checkbox" name="hide" defaultChecked={session?.hide} /> Also lock when
                this tab is hidden
              </label>
              <Button disabled={busy}>{busy ? 'Working…' : title}</Button>
              {record?.envelope.recovery && !session && (
                <Button
                  disabled={busy}
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setRecover(!recover);
                    setError('');
                  }}
                >
                  {recover ? 'Use password' : 'Use recovery key'}
                </Button>
              )}
            </form>
          )
        )}
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
