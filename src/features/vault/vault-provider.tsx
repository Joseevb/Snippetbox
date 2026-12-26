import type { ReactNode } from 'react';

import { Result } from 'better-result';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import type { SecretContent } from '#/features/snippets/schemas/snippet.schema';

import { Button } from '#/components/ui/button';
import { useLibraryState } from '#/features/dashboard/library-provider';
import { secretContentSchema } from '#/features/snippets/schemas/snippet.schema';

import type { Session } from './access';

import { decryptSecret } from './crypto';
import { readSecret } from './server/vault.functions';
import { useLock } from './use-lock';
import { VaultDialog } from './vault-dialog';

type Contents = Record<string, SecretContent | null>;
type Vault = { session: Session | null; contents: Contents; request: () => void; lock: () => void };
const Context = createContext<Vault | null>(null);
export function useVault() {
  const vault = useContext(Context);
  if (!vault) throw new Error('Vault provider missing');
  return vault;
}
async function load(userId: string, id: string, key: CryptoKey) {
  const payload = await readSecret({ data: { userId, id } });
  const body = await decryptSecret(key, userId, id, payload);
  return secretContentSchema.parse(JSON.parse(body));
}
export function VaultProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [{ user, snippets }] = useLibraryState();
  const [session, setSession] = useState<Session | null>(null);
  const [dialog, setDialog] = useState(false);
  const [contents, setContents] = useState<Contents>({});
  // Cache only within this unlocked session. A replaced library row invalidates its entry.
  const cache = useRef(new WeakMap<(typeof snippets)[number], SecretContent>());
  const epoch = useRef(0);
  const generation = epoch.current;
  const lock = useCallback(() => {
    epoch.current++;
    cache.current = new WeakMap();
    setContents({});
    setSession(null);
    setDialog(false);
  }, []);
  useLock(session || dialog ? user?.id : undefined, !!session?.hide, lock);
  useEffect(() => {
    if (!session || !user) return;
    let cancelled = false;
    const stale = () => cancelled || epoch.current !== generation;
    async function hydrate(owner: string, key: CryptoKey) {
      const next: Contents = {};
      for (const row of snippets) {
        if (cancelled) return;
        if (!row.secret) continue;
        const cached = cache.current.get(row);
        if (cached) {
          next[row.id] = cached;
          continue;
        }
        const result = await Result.tryPromise(() => load(owner, row.id, key));
        if (stale()) return;
        if (result.isOk()) cache.current.set(row, result.value);
        next[row.id] = result.isOk() ? result.value : null;
      }
      if (!stale()) setContents(next);
    }
    hydrate(user.id, session.key);
    return () => {
      cancelled = true;
    };
  }, [session, user, snippets, generation]);
  return (
    <Context.Provider value={{ session, contents, request: () => setDialog(true), lock }}>
      {children}
      {dialog && user && (
        <VaultDialog
          userId={user.id}
          session={session}
          close={() => setDialog(false)}
          accept={({ key, revision, hide }) => {
            if (epoch.current !== generation) return;
            setDialog(false);
            cache.current = new WeakMap();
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
