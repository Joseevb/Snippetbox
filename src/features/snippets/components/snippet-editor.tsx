import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';

import { Button } from '#/components/ui/button';
import { Switch } from '#/components/ui/switch';
import { useLibraryState } from '#/features/dashboard/library-provider';
import { SecretEditor } from '#/features/vault/secret-editor';

import type { EditorProps } from './snippet-form';

import { SnippetForm } from './snippet-form';

export function SnippetEditor(props: Readonly<EditorProps>) {
  const [{ user }] = useLibraryState();
  const [secure, setSecure] = useState(false);
  const [started, setStarted] = useState(false);
  return (
    <main className="dark min-h-dvh min-w-0 flex-1 bg-toolbar p-2 text-ink">
      <div className="min-h-[calc(100dvh-1rem)] rounded-2xl border border-divider bg-library p-4 md:p-8">
        <div className="mx-auto max-w-5xl">
          <Button asChild variant="ghost" className="mb-4 text-subtle">
            <Link to="/">
              <ArrowLeft />
              Library
            </Link>
          </Button>
          <h1 className="mb-6 text-2xl font-semibold">
            {props.snippet ? 'Edit snippet' : 'New snippet'}
          </h1>
          {!props.snippet && (
            <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
              <Switch
                id="secret"
                checked={secure}
                disabled={!user || started}
                onCheckedChange={setSecure}
              />
              <label htmlFor="secret">Secret snippet</label>
              {!user && (
                <Link className="text-mint" to="/auth">
                  Sign in to encrypt
                </Link>
              )}
              {user && (
                <span className="text-subtle">
                  Choose before entering content. This cannot be changed later.
                </span>
              )}
            </div>
          )}
          <div
            onInputCapture={(e) => {
              if ((e.target as HTMLElement).closest('form')) setStarted(true);
            }}
          >
            {(props.snippet?.secret ?? secure) ? (
              <SecretEditor {...props} />
            ) : (
              <SnippetForm {...props} />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
