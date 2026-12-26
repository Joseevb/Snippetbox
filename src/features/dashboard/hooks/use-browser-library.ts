import type { Dispatch, SetStateAction } from 'react';

import { Result } from 'better-result';
import { useEffect, useRef, useState } from 'react';

import type { Library } from '../types';

import { readLibrary, serializeLibrary, storageKey } from '../lib/browser-library';

export function useBrowserLibrary(library: Library, setLibrary: Dispatch<SetStateAction<Library>>) {
  const guest = library.user === null;
  const [ready, setReady] = useState(!guest);
  const [warning, setWarning] = useState('');
  const lastLoaded = useRef<Library | null>(null);

  useEffect(() => {
    if (!guest) return;
    function restore() {
      const result = Result.try(() => readLibrary(localStorage.getItem(storageKey)));
      if (result.isOk()) {
        const restored = result.value;
        lastLoaded.current = restored;
        setLibrary(restored);
        setWarning('');
      } else {
        lastLoaded.current = null;
        setWarning(
          'Browser storage is unavailable or unreadable. Changes will only last until you reload.',
        );
      }
      setReady(true);
    }
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) restore();
    }
    restore();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [guest, setLibrary]);

  useEffect(() => {
    if (!guest || !ready || !lastLoaded.current || lastLoaded.current === library) return;
    const result = Result.try(() => localStorage.setItem(storageKey, serializeLibrary(library)));
    if (result.isOk()) {
      lastLoaded.current = library;
      setWarning('');
    } else {
      setWarning(
        'This browser could not save your changes. Copy your work before leaving this page.',
      );
    }
  }, [guest, ready, library]);
  return { ready, warning };
}
