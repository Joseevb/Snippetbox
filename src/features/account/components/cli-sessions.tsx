import { useState } from 'react';

import type { cliSettings } from '#/features/cli/server/tokens.functions';

import { Button } from '#/components/ui/button';

type Props = {
  sessions: Awaited<ReturnType<typeof cliSettings>>['sessions'];
  revoke: (id: string | null) => Promise<void>;
};

export function CliSessions({ sessions, revoke }: Readonly<Props>) {
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  async function remove(id: string | null) {
    setPending(true);
    await revoke(id);
    setConfirm(false);
    setPending(false);
  }
  return (
    <section className="grid gap-3" aria-label="Browser sessions">
      <h3 className="font-medium">CLI sessions</h3>
      <p className="text-sm text-subtle">
        {sessions.length
          ? 'Match the session ID with snippetbox auth status. Revoking a session signs that CLI out immediately.'
          : 'No active browser logins.'}
      </p>
      {sessions.map((item) => (
        <div key={item.id} className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium break-all">{item.name}</p>
            <p className="font-mono text-sm">{item.id.slice(0, 8)}</p>
            <p className="text-xs text-subtle">
              Signed in {item.createdAt.toLocaleString()} · Last used{' '}
              {item.lastUsedAt?.toLocaleString() ?? 'Never'}
            </p>
            <p className="text-xs text-subtle">
              Expires if unused by {item.idleUntil.toLocaleDateString()} · Ends by{' '}
              {item.expiresAt.toLocaleDateString()}
            </p>
          </div>
          <Button disabled={pending} variant="outline" onClick={() => remove(item.id)}>
            Revoke session
          </Button>
        </div>
      ))}
      {sessions.length > 0 &&
        (confirm ? (
          <div className="grid gap-2">
            <p>Sign out every CLI browser session? Personal tokens will keep working.</p>
            <Button variant="destructive" disabled={pending} onClick={() => remove(null)}>
              Sign out all CLI sessions
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => setConfirm(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button disabled={pending} variant="outline" onClick={() => setConfirm(true)}>
            Revoke all sessions
          </Button>
        ))}
    </section>
  );
}
