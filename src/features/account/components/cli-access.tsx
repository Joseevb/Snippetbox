import { Result } from 'better-result';
import { useState } from 'react';

import { Button } from '#/components/ui/button';
import { Input } from '#/components/ui/input';
import { tokenForm } from '#/features/cli/schema';
import {
  cliSettings,
  createToken,
  revokeCliSessions,
  revokeToken,
} from '#/features/cli/server/tokens.functions';
import { defineFormConfig } from '#/lib/form/define-form-config';

import { AccountForm } from './account-form';
import { CliSessions } from './cli-sessions';

type Settings = Awaited<ReturnType<typeof cliSettings>>;
function formFields({ items, folders }: Settings) {
  return defineFormConfig<{ name: string; days: string; grant: string }>()({
    name: { type: 'text', label: 'Token name', placeholder: 'Work laptop' },
    grant: {
      type: 'select',
      label: 'Read access',
      options: [
        ...items.map((x) => ({
          value: 'snippet:' + x.id,
          label: x.title + ' · ' + x.id.slice(0, 8),
        })),
        ...folders.map((x) => ({ value: 'collection:' + x.id, label: 'Collection · ' + x.title })),
        { value: 'library', label: 'Entire non-secret library' },
      ],
    },
    days: {
      type: 'select',
      label: 'Expires after',
      options: ['1', '7', '30'].map((value) => ({
        value,
        label: value === '1' ? '1 day' : value + ' days',
      })),
    },
  });
}
export function CliAccess() {
  const [settings, setSettings] = useState<Settings>();
  const [token, setToken] = useState('');
  const [failed, setFailed] = useState(false);
  async function refresh(change?: () => Promise<void>) {
    const result = await Result.tryPromise(async () => {
      await change?.();
      return cliSettings();
    });
    setFailed(result.isErr());
    if (result.isOk()) setSettings(result.value);
  }
  return (
    <>
      <p className="text-sm text-subtle">
        Tokens allow downloading ordinary snippets. Choose the narrowest access you need. Collection
        and library access includes future snippets.
      </p>
      {failed && <p role="alert">Could not update tokens. Please retry.</p>}
      {!settings ? (
        <Button variant="outline" onClick={() => refresh()}>
          Manage CLI access
        </Button>
      ) : (
        <>
          <CliSessions
            sessions={settings.sessions}
            revoke={(id) => refresh(() => revokeCliSessions({ data: id }))}
          />
          <h3 className="font-medium">Personal access tokens</h3>
          {settings.tokens.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0 break-all">
                {item.name}
                <p className="text-xs text-subtle">
                  {item.scope} {item.target} · Expires {item.expiresAt.toLocaleDateString()}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setToken('');
                  refresh(() => revokeToken({ data: item.id }));
                }}
              >
                Revoke
              </Button>
            </div>
          ))}
          {token ? (
            <>
              <label htmlFor="issued-token">Copy this token now. It cannot be shown again.</label>
              <Input id="issued-token" readOnly value={token} onFocus={(e) => e.target.select()} />
              <Button onClick={() => setToken('')}>Done</Button>
            </>
          ) : (
            <AccountForm
              defaultValues={{ name: '', days: '7', grant: '' }}
              config={formFields(settings)}
              schema={tokenForm}
              label="Create token"
              success="Token created"
              save={async (values) => {
                const value = await createToken({ data: tokenForm.parse(values) });
                if (!value)
                  return {
                    error: {
                      message: 'Sign out and sign back in to create a token within 15 minutes.',
                    },
                  };
                setToken(value);
                await refresh();
                return { error: null };
              }}
            />
          )}
        </>
      )}
    </>
  );
}
