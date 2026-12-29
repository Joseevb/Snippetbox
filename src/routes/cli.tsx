import { Link, createFileRoute } from '@tanstack/react-router';
import { Result } from 'better-result';
import { useState } from 'react';

import { AuthLayout } from '#/components/auth-layout';
import { Button } from '#/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card';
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
    <AuthLayout>
      <Card className="min-w-0 gap-5 border border-divider bg-library text-ink shadow-xl">
        <CardHeader>
          <CardTitle className="text-xl">Authorize Snippetbox CLI</CardTitle>
          <CardDescription className="text-subtle">
            {session ? (
              <>
                Signed in as{' '}
                <strong className="wrap-anywhere text-ink">{session.user.email}</strong>
              </>
            ) : (
              'Sign in to review this request and choose whether to allow access.'
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm">
          <p className="rounded-lg bg-editor p-4 leading-relaxed">
            The CLI can list and download your snippets on this computer. It cannot change them or
            access secret snippets.
          </p>
          {session && (
            <p className="text-subtle">
              Access ends after 30 days of inactivity or 90 days total. Revoke it anytime in Account
              → CLI access.
            </p>
          )}
          <p className="text-subtle">
            Only continue if you ran <code className="text-ink">snippetbox auth login</code> on this
            computer.
          </p>
          {status === 'error' && (
            <p role="alert">Approval failed. Restart login from your terminal.</p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              className="h-10 border-divider bg-transparent"
              variant="outline"
              disabled={status === 'pending'}
              onClick={() => finish(false)}
            >
              Deny
            </Button>
            {session ? (
              <Button
                className="h-10 flex-1 bg-mint text-editor hover:bg-mint/90"
                disabled={status !== 'ready'}
                onClick={() => finish(true)}
              >
                Allow read access
              </Button>
            ) : (
              <Button className="h-10 flex-1 bg-mint text-editor hover:bg-mint/90" asChild>
                <Link to="/auth" search={{ cli: request }}>
                  Sign in
                </Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
