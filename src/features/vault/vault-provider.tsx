import type { ReactNode } from 'react';

import { Result } from 'better-result';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import type { SecretContent } from '#/features/snippets/schemas/snippet.schema';

import { Button } from '#/components/ui/button';
import { useLibraryState } from '#/features/dashboard/library-provider';
import { snippetContentSchema } from '#/features/snippets/schemas/snippet.schema';

import type { Session } from './access';

import { decryptSecret } from './crypto';
import { readSecret } from './server/vault.functions';
import { useLock } from './use-lock';
import { VaultDialog } from './vault-dialog';

type Contents = Record<string, SecretContent | null>;
type Vault = {
  current: () => boolean;
  session: Session | null;
  contents: Contents;
  request: () => void;
  lock: () => void;
};
const Context = createContext<Vault | null>(null);
export function useVault() {
  const vault = useContext(Context);
  if (!vault) throw new Error('Vault provider missing');
  return vault;
}
async function load(userId: string, id: string, key: CryptoKey) {
  const payload = await readSecret({ data: { userId, id } });
  const body = await decryptSecret(key, userId, id, payload);
  return snippetContentSchema.parse(JSON.parse(body));
}
export function VaultProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [{ user, snippets }] = useLibraryState();
  const [session, setSession] = useState<Session | null>(null);
  const [dialog, setDialog] = useState(false);
  // Key each decrypted value by the exact library row. Replacement invalidates it immediately.
  const [cache, setCache] = useState(
    () => new WeakMap<(typeof snippets)[number], SecretContent | null>(),
  );
  const [, refresh] = useState(0);
  const contents: Contents = {};
  for (const row of snippets) {
    const value = cache.get(row);
    if (value !== undefined) contents[row.id] = value;
  }
  const epoch = useRef(0);
  const generation = epoch.current;
  const lock = useCallback(() => {
    epoch.current++;
    setCache(new WeakMap());

    setSession(null);
    setDialog(false);
  }, []);
  useLock(session || dialog ? user?.id : undefined, !!session?.hide, lock);
  useEffect(() => {
    if (!session || !user) return;
    let cancelled = false;
    const queue = snippets.filter((row) => row.secret && !cache.has(row)).values();
    async function worker(owner: string, key: CryptoKey) {
      for (;;) {
        const { value: row, done } = queue.next();
        if (done) return;
        const result = await Result.tryPromise(() => load(owner, row.id, key));
        if (cancelled || epoch.current !== generation) return;
        cache.set(row, result.isOk() ? result.value : null);
        refresh((value) => value + 1);
      }
    }
    for (let i = 0; i < 4; i++) worker(user.id, session.key);
    return () => {
      cancelled = true;
    };
  }, [session, user, snippets, generation, cache]);
  useEffect(
    () => () => {
      epoch.current++;
    },
    [],
  );
  return (
    <Context.Provider
      value={{
        current: () => epoch.current === generation,
        session,
        contents,
        request: () => setDialog(true),
        lock,
      }}
    >
      {children}
      {dialog && user && (
        <VaultDialog
          userId={user.id}
          session={session}
          close={() => setDialog(false)}
          accept={({ key, revision, hide }) => {
            if (epoch.current !== generation) return;
            epoch.current++;
            setDialog(false);
            setCache(new WeakMap());
            setSession({ key, revision, hide });
          }}
        />
      )}
    </Context.Provider>
  );
}
export function VaultControls() {
  const { session, request, lock } = useVault();
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button size="sm" variant="outline" onClick={request}>
        {session ? 'Vault settings' : 'Unlock vault'}
      </Button>
      {session && (
        <Button size="sm" variant="ghost" onClick={lock}>
          Lock vault
        </Button>
      )}
    </div>
  );
}
