import type { ReactNode } from 'react';

import { Link, createFileRoute } from '@tanstack/react-router';
import { ArrowLeft, LogOut } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '#/components/ui/badge';
import { Button } from '#/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card';
import { BrowserImport } from '#/features/account/components/browser-import';
import { CliAccess } from '#/features/account/components/cli-access';
import { EmailForm } from '#/features/account/components/email-form';
import { PasswordForm } from '#/features/account/components/password-form';
import { ProfileForm } from '#/features/account/components/profile-form';
import { signOut } from '#/lib/auth-client';
import { authResult } from '#/lib/auth-result';
import { getAccount } from '#/lib/auth.functions';
import { socialProviders } from '#/lib/social-providers';

export const Route = createFileRoute('/account')({
  loader: () => getAccount(),
  gcTime: 0,
  preload: false,
  component: AccountPage,
});

function Section({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <Card className="bg-editor text-ink ring-divider">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">{children}</CardContent>
    </Card>
  );
}

function GuestAccount() {
  return (
    <Section title="Browsing as a guest">
      <p className="text-sm leading-relaxed text-subtle">
        Your snippets are saved only in this browser. Anyone using this browser profile can see
        them, and clearing site data removes them. Sign in to save new snippets to your account and
        choose whether to import your browser library.
      </p>
      <div className="flex gap-3">
        <Button asChild className="bg-mint text-editor hover:bg-mint/90">
          <Link to="/auth" search={{ redirect: '/account' }}>
            Sign in
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/auth/sign-up" search={{ redirect: '/account' }}>
            Create account
          </Link>
        </Button>
      </div>
    </Section>
  );
}

function SignOutButton() {
  const navigate = Route.useNavigate();
  const [failed, setFailed] = useState(false);
  async function logout() {
    const result = await authResult(() => signOut());
    if (result.isOk()) {
      const channel = new BroadcastChannel('snippetbox-lock');
      channel.postMessage('logout');
      channel.close();
    }
    if (result.isErr()) setFailed(true);
    else await navigate({ to: '/', replace: true });
  }
  return (
    <div>
      <Button variant="outline" onClick={logout}>
        <LogOut />
        Sign out
      </Button>
      {failed && <p role="alert">Sign out failed. Try again.</p>}
    </div>
  );
}

function AccountPage() {
  const session = Route.useLoaderData();
  return (
    <main className="dark min-h-dvh min-w-0 flex-1 bg-toolbar p-2 text-ink">
      <div className="min-h-[calc(100dvh-1rem)] rounded-2xl border border-divider bg-library p-4 md:p-8">
        <div className="mx-auto grid max-w-2xl gap-5">
          <Button asChild variant="ghost" className="justify-self-start text-subtle">
            <Link to="/">
              <ArrowLeft />
              Library
            </Link>
          </Button>
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold">Account</h1>
            {session && <SignOutButton />}
          </div>
          {session ? (
            <>
              <Section title="Profile">
                <ProfileForm name={session.user.name} image={session.user.image} />
              </Section>
              <BrowserImport userId={session.user.id} />
              <Section title="CLI access">
                <CliAccess />
              </Section>
              <Section title="Email">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-all">{session.user.email}</span>
                  <Badge variant="secondary">
                    {session.user.emailVerified ? 'Verified' : 'Unverified'}
                  </Badge>
                </div>
                {session.canChangeEmail ? (
                  <EmailForm />
                ) : (
                  <p className="text-sm text-subtle">
                    Email changes require verification mail, which is unavailable on this server.
                  </p>
                )}
              </Section>
              {session.providers.includes('credential') ? (
                <Section title="Password">
                  <PasswordForm />
                </Section>
              ) : (
                <Section title="Sign-in method">
                  {socialProviders
                    .filter((p) => session.providers.includes(p.id))
                    .map((p) => (
                      <div key={p.id} className="flex items-center gap-2">
                        <img alt="" className="size-5 invert" src={p.icon} />
                        {p.name}
                      </div>
                    ))}
                  <p className="text-sm text-subtle">
                    Manage your password with your sign-in provider.
                  </p>
                </Section>
              )}
            </>
          ) : (
            <GuestAccount />
          )}
        </div>
      </div>
    </main>
  );
}
