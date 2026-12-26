import { mutationOptions, useMutation } from '@tanstack/react-query';

import type { SocialProvider } from '#/lib/social-providers';
import type { AuthDestination } from '#/types/routes';

import { Button } from '#/components/ui/button';
import { Separator } from '#/components/ui/separator';
import { Spinner } from '#/components/ui/spinner';
import { authClient } from '#/lib/auth-client';
import { authResult } from '#/lib/auth-result';
import { socialProviders } from '#/lib/social-providers';

type ProviderId = SocialProvider['id'];
type Props = { enabled: Record<ProviderId, boolean>; destination: AuthDestination };

function SocialButton({
  provider,
  disabled,
  busy,
  onClick,
}: Readonly<{ provider: SocialProvider; disabled: boolean; busy: boolean; onClick: () => void }>) {
  const label = 'Continue with ' + provider.name;
  return (
    <Button
      type="button"
      className="h-11 border-divider bg-editor hover:bg-selected"
      variant="outline"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {busy ? <Spinner /> : <img className="size-5 invert" src={provider.icon} alt="" />}
    </Button>
  );
}

export function SocialSignOn({ enabled, destination }: Readonly<Props>) {
  const providers = socialProviders.filter(({ id }) => enabled[id]);
  const login = useMutation(
    mutationOptions({
      mutationFn: (provider: ProviderId) =>
        authResult(() =>
          authClient.signIn.social({
            provider,
            callbackURL: destination,
            errorCallbackURL: '/auth?redirect=' + encodeURIComponent(destination),
          }),
        ),
    }),
  );
  const pending = login.isPending ? login.variables : null;
  if (!providers.length) return null;
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3 text-xs whitespace-nowrap text-subtle">
        <Separator className="flex-1 bg-divider" />
        or continue with
        <Separator className="flex-1 bg-divider" />
      </div>
      <div className="grid auto-cols-fr grid-flow-col gap-3">
        {providers.map((provider) => (
          <SocialButton
            key={provider.id}
            provider={provider}
            disabled={pending !== null}
            busy={pending === provider.id}
            onClick={() => login.mutate(provider.id)}
          />
        ))}
      </div>
      {login.data?.isErr() && (
        <p role="alert" className="text-sm text-destructive">
          {login.data.error}
        </p>
      )}
    </div>
  );
}
