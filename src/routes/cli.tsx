import { Link, createFileRoute } from '@tanstack/react-router';
import { Result } from 'better-result';
import { useState } from 'react';

import { Button } from '#/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card';
import { consent } from '#/features/cli/schema';
import { approveCli } from '#/features/cli/server/tokens.functions';
import { getServerSession } from '#/lib/auth.functions';

export const Route = createFileRoute('/cli')({
  validateSearch: consent,
  loader: () => getServerSession(),
  gcTime: 0,
  preload: false,
  headers: () => ({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
  }),
  component: ConsentPage,
});
function ConsentPage() {
  const session = Route.useLoaderData();
  const request = Route.useSearch();
  const [status, setStatus] = useState<'ready' | 'pending' | 'error'>('ready');
  async function finish(approve: boolean) {
    const callback = new URL(request.redirect_uri);
    callback.searchParams.set('state', request.state);
    if (approve && session) {
      setStatus('pending');
      const result = await Result.tryPromise(() =>
        approveCli({ data: { ...request, userId: session.user.id } }),
      );
      if (result.isErr()) {
        setStatus('error');
        return;
      }
      callback.searchParams.set('code', result.value);
    } else callback.searchParams.set('error', 'access_denied');
    window.location.replace(callback.href);
  }
  return (
    <main className="dark flex min-h-dvh items-center justify-center bg-library p-5 text-ink">
      <Card className="w-full max-w-md gap-4 bg-editor text-ink">
        <CardHeader>
          <CardTitle>Authorize Snippetbox CLI</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {session ? (
            <>
              <p>
                Allow the CLI on this computer to list and download all ordinary snippets for{' '}
                <strong>{session.user.email}</strong> for up to 90 days?
              </p>
              <p className="text-sm text-subtle">
                Access ends after 30 days of inactivity. Revoke it under Account → CLI access.
                Secret snippets are excluded. Only approve if you just ran snippetbox auth login on
                this computer.
              </p>
              {status === 'error' && (
                <p role="alert">Approval failed. Restart login from your terminal.</p>
              )}
              <Button disabled={status !== 'ready'} onClick={() => finish(true)}>
                Allow read access
              </Button>
            </>
          ) : (
            <>
              <p>Sign in in a new tab, then return here to review access.</p>
              <Button asChild>
                <Link to="/auth" target="_blank" rel="noopener noreferrer">
                  Sign in
                </Link>
              </Button>
              <Button onClick={() => window.location.reload()}>Continue after signing in</Button>
            </>
          )}
          <Button variant="outline" disabled={status === 'pending'} onClick={() => finish(false)}>
            Deny
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
