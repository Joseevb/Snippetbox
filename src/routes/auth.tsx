import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useRouter,
  useRouterState,
} from '@tanstack/react-router';
import * as z from 'zod';

import { AuthLayout } from '#/components/auth-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card';
import { consent } from '#/features/cli/schema';
import { getEnabledProviders, getServerSession } from '#/lib/auth.functions.ts';
import { authDestinations } from '#/types/routes';

import { SocialSignOn } from './auth/-components/social-sign-on';

export const Route = createFileRoute('/auth')({
  validateSearch: z.object({
    cli: consent.optional(),
    error: z.string().optional(),
    redirect: z.enum(authDestinations).optional().catch(undefined),
  }),

  beforeLoad: async ({ search }) => {
    const data = await getServerSession();

    if (data && search.cli) {
      throw redirect({ to: '/cli', search: search.cli, replace: true });
    }
    if (data) {
      throw redirect({
        to: search.redirect ?? '/',
        replace: true,
      });
    }
  },

  loader: () => getEnabledProviders(),
  component: AuthPage,
});

function AuthPage() {
  const providers = Route.useLoaderData();
  const router = useRouter();
  const { redirect: destination, cli, error } = Route.useSearch();
  const search = { redirect: destination, cli };
  const callbackURL = cli
    ? router.buildLocation({ to: '/cli', search: cli }).href
    : (destination ?? '/');
  const errorCallbackURL = router.buildLocation({ to: '/auth', search }).href;
  const signup = useRouterState({
    select: (state) => state.location.pathname.endsWith('/sign-up'),
  });
  return (
    <AuthLayout>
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
          <SocialSignOn
            enabled={providers}
            callbackURL={callbackURL}
            errorCallbackURL={errorCallbackURL}
          />
          <p className="text-center text-sm text-subtle">
            {signup ? 'Already have an account?' : 'New to Snippetbox?'}{' '}
            <Link
              className="font-medium text-mint hover:underline"
              to={signup ? '/auth' : '/auth/sign-up'}
              search={search}
            >
              {signup ? 'Sign in' : 'Sign up'}
            </Link>
          </p>
        </CardContent>
      </Card>
      <Link to="/" className="justify-self-center text-sm text-subtle hover:text-ink">
        Continue as guest
      </Link>
    </AuthLayout>
  );
}
