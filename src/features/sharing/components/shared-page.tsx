import { Result } from 'better-result';
import { useEffect, useState } from 'react';

import { Button } from '#/components/ui/button';
import { Card, CardDescription, CardTitle } from '#/components/ui/card';
import { CodePreview } from '#/features/dashboard/components/code-preview';
import { FilePreview } from '#/features/snippets/files/file-preview';
import { useSession } from '#/lib/auth-client';

import type { SharedView } from '../schema';

import { loadShare } from '../server/share.functions';
import { SharedEditor } from './shared-editor';

export function SharedPage() {
  const [token, setToken] = useState<string>();
  useEffect(() => {
    const sync = () => setToken(location.hash.slice(1));
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return (
    <main className="dark min-h-dvh min-w-0 flex-1 bg-library p-5 text-ink">
      <div className="mx-auto grid max-w-5xl gap-5">
        <a href="/" className="text-sm font-semibold text-mint">
          snippetbox
        </a>
        {token !== undefined && <SharedContent key={token} token={token} />}
      </div>
    </main>
  );
}
export function SharedContent({ token }: Readonly<{ token: string }>) {
  const { data: session } = useSession();
  const [view, setView] = useState<SharedView | null>();
  const [editing, setEditing] = useState('');
  const [version, reload] = useState(0);
  useEffect(() => {
    let active = true;
    if (!token) return;
    Result.tryPromise(() => loadShare({ data: token })).then((result) => {
      if (active) setView(result.isOk() ? result.value : null);
    });
    return () => {
      active = false;
    };
  }, [token, version]);
  if (!token || view === null)
    return <p role="alert">This link is invalid, expired or no longer available.</p>;
  if (!view) return <p role="status">Opening shared content…</p>;
  const write = view.access === 'write';
  return (
    <>
      <header className="grid gap-2">
        <p className="text-sm text-subtle">
          Shared {view.kind} · {write ? 'Read and edit' : 'Read only'} ·{' '}
          {view.expires ? 'Expires ' + new Date(view.expires).toLocaleString() : 'No expiry'}
        </p>
        <h1 className="text-xl font-semibold">{view.title}</h1>
        {write && !session && (
          <a href="/auth" target="_blank" rel="noopener noreferrer" className="text-mint">
            Sign in to edit, then return to this tab
          </a>
        )}
      </header>
      {!view.items.length && <p>No shared snippets in this collection.</p>}
      {view.items.map((item) => (
        <Card key={item.id} className="min-w-0 gap-4 bg-editor p-5 text-ink">
          {view.kind === 'collection' && <CardTitle>{item.title}</CardTitle>}
          {editing === item.id && session ? (
            <SharedEditor
              item={item}
              token={token}
              cancel={() => setEditing('')}
              saved={() => {
                setEditing('');
                setView(undefined);
                reload((n) => n + 1);
              }}
            />
          ) : (
            <>
              {item.description && <CardDescription>{item.description}</CardDescription>}
              {item.files.length ? (
                <FilePreview
                  readOnly
                  snippetId={item.id}
                  secret={false}
                  entries={item.files}
                  language={item.language}
                />
              ) : (
                <CodePreview code={item.code} language={item.language} />
              )}
              {write && session && (
                <Button
                  disabled={!!editing}
                  variant="outline"
                  className="justify-self-start"
                  onClick={() => setEditing(item.id)}
                >
                  Edit original
                </Button>
              )}
            </>
          )}
        </Card>
      ))}
    </>
  );
}
