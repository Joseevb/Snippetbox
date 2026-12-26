import type { Dispatch, ReactNode, SetStateAction } from 'react';

import { createContext, useContext, useState } from 'react';

import { Alert, AlertDescription } from '#/components/ui/alert';

import type { Library } from './types';

import { useBrowserLibrary } from './hooks/use-browser-library';

const LibraryContext = createContext<[Library, Dispatch<SetStateAction<Library>>] | null>(null);

export function LibraryProvider({
  initial,
  children,
}: Readonly<{ initial: Library; children: ReactNode }>) {
  const state = useState(initial);
  const { ready, warning } = useBrowserLibrary(...state);
  if (!ready)
    return (
      <div role="status" className="min-h-dvh flex-1 bg-toolbar p-6 text-subtle">
        Loading library…
      </div>
    );
  return (
    <LibraryContext.Provider value={state}>
      {warning && (
        <Alert
          variant="destructive"
          className="fixed top-3 left-1/2 z-50 max-w-lg -translate-x-1/2 bg-editor"
        >
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      )}
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibraryState() {
  const state = useContext(LibraryContext);
  if (!state) throw new Error('LibraryProvider is required');
  return state;
}
