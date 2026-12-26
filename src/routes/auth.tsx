import { Link, Outlet, createFileRoute, redirect, useRouterState } from '@tanstack/react-router';
import { CodeXml } from 'lucide-react';
import * as z from 'zod';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card';
import { getEnabledProviders, getServerSession } from '#/lib/auth.functions.ts';
import { authDestinations } from '#/types/routes';

import { SocialSignOn } from './auth/-components/social-sign-on';

export const Route = createFileRoute('/auth')({
  validateSearch: z.object({
    error: z.string().optional(),
    redirect: z.enum(authDestinations).optional().catch(undefined),
  }),

  beforeLoad: async ({ search }) => {
    const data = await getServerSession();

    if (data) {
      throw redirect({
        to: search.redirect ?? '/',
        replace: true,
      });
    }
  },

  loader: () => getEnabledProviders(),
  component: AuthLayout,
});

function AuthLayout() {
  const providers = Route.useLoaderData();
  const { redirect: destination, error } = Route.useSearch();
  const signup = useRouterState({
    select: (state) => state.location.pathname.endsWith('/sign-up'),
  });
  return (
    <main className="dark flex min-h-dvh min-w-0 flex-1 flex-col items-center justify-center bg-toolbar px-4 py-8 text-ink">
      <div className="grid w-full max-w-md gap-5">
        <Link to="/" className="flex items-center gap-2 justify-self-center text-lg font-semibold">
          <CodeXml className="size-8 rounded-lg bg-mint p-1.5 text-editor" />
          snippetbox
        </Link>
        <Card className="gap-5 border border-divider bg-library text-ink shadow-xl">
          <CardHeader>
            <CardTitle className="text-xl">{signup ? 'Create your account' : 'Sign in'}</CardTitle>
            <CardDescription className="text-subtle">
              {signup
                ? 'Save your snippets and collections across devices.'
                : 'Access your saved snippets and collections.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                Social sign-in failed. Please try again.
              </p>
            )}
            <Outlet />
            <SocialSignOn enabled={providers} destination={destination ?? '/'} />
            <p className="text-center text-sm text-subtle">
              {signup ? 'Already have an account?' : 'New to Snippetbox?'}{' '}
              <Link
                className="font-medium text-mint hover:underline"
                to={signup ? '/auth' : '/auth/sign-up'}
                search={{ redirect: destination }}
              >
                {signup ? 'Sign in' : 'Sign up'}
              </Link>
            </p>
          </CardContent>
        </Card>
        <Link to="/" className="justify-self-center text-sm text-subtle hover:text-ink">
          Continue as guest
        </Link>
      </div>
    </main>
  );
}
