import { Result } from 'better-result';
import { useState } from 'react';

import { FormRenderer } from '#/components/form/form-renderer';
import { Button } from '#/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '#/components/ui/dialog';
import { Input } from '#/components/ui/input';
import { defineFormConfig } from '#/lib/form/define-form-config';
import { useAppForm } from '#/lib/form/form-hook';
import { setSubmitError } from '#/lib/form/set-submit-error';

import type { Invite, Target } from '../schema';

import { createShare, revokeShare } from '../server/share.functions';

type Settings = Pick<Invite, 'access' | 'lifetime'>;
const defaults: Settings = { access: 'read', lifetime: 'day' };
const fields = defineFormConfig<Settings>()({
  access: {
    type: 'select',
    label: 'Permission',
    controlClassName: 'w-full',
    options: [
      { label: 'Read only', value: 'read' },
      { label: 'Read and edit', value: 'write' },
    ],
  },
  lifetime: {
    type: 'select',
    label: 'Expires',
    controlClassName: 'w-full',
    options: [
      { value: 'hour', label: 'In 1 hour' },
      { value: 'day', label: 'In 24 hours' },
      { value: 'week', label: 'In 7 days' },
      { value: 'permanent', label: 'Never' },
    ],
  },
});
type Props = { target: Target; close: () => void };
export function ShareDialog({ target, close }: Readonly<Props>) {
  const [url, setUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const form = useAppForm({
    defaultValues: defaults,
    onSubmit: async ({ value, formApi }) => {
      setBusy(true);
      setNotice('');
      const result = await Result.tryPromise(() => createShare({ data: { ...target, ...value } }));
      setBusy(false);
      if (result.isErr()) setSubmitError(formApi, 'Unable to create a link. Check your session.');
      else setUrl(location.origin + '/share#' + result.value);
    },
  });
  async function revoke() {
    setBusy(true);
    const result = await Result.tryPromise(() => revokeShare({ data: target }));
    setBusy(false);
    setConfirm(false);
    setUrl('');
    setNotice(result.isOk() ? 'All previous links revoked.' : 'Could not revoke links. Try again.');
  }
  async function copy() {
    const result = await Result.tryPromise(() => navigator.clipboard.writeText(url));
    setNotice(result.isOk() ? 'Link copied.' : 'Select and copy the link manually.');
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent className="dark bg-library text-ink">
        <DialogTitle>Share {target.kind}</DialogTitle>
        <DialogDescription>
          Anyone with the link can read and copy. Editing requires sign-in and changes the original
          for everyone.{' '}
          {target.kind === 'collection' &&
            'Includes current and future non-secret members. Editors can change these snippets in every collection they belong to.'}
        </DialogDescription>
        {confirm ? (
          <>
            <p>
              Revoke all links issued for this {target.kind}, including permanent links? This cannot
              be undone.
            </p>
            <Button disabled={busy} variant="destructive" onClick={revoke}>
              Revoke all links
            </Button>
            <Button disabled={busy} variant="ghost" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            {url ? (
              <>
                <Input
                  aria-label="Sharing link"
                  readOnly
                  value={url}
                  onFocus={(e) => e.target.select()}
                />
                <Button onClick={copy}>Copy link</Button>
              </>
            ) : (
              <form.AppForm>
                <form
                  className="grid gap-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    form.handleSubmit();
                  }}
                >
                  <FormRenderer form={form} config={fields} />
                  <form.FormErrors />
                  <form.SubmitButton disabled={busy}>Create link</form.SubmitButton>
                </form>
              </form.AppForm>
            )}
            <Button
              disabled={busy}
              variant="ghost"
              onClick={() => {
                setNotice('');
                setConfirm(true);
              }}
            >
              Revoke previous links
            </Button>
          </>
        )}
        {notice && <p role="status">{notice}</p>}
      </DialogContent>
    </Dialog>
  );
}
