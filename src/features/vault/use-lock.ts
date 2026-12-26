import { Result } from 'better-result';
import { useEffect } from 'react';

import { getSession } from '#/lib/auth-client';

export function useLock(owner: string | undefined, hide: boolean, lock: () => void) {
  useEffect(() => {
    if (!owner) return;
    if (hide && document.hidden) {
      lock();
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const idle = 300_000;
    let deadline = Date.now() + idle;
    let timer = setTimeout(lock, idle);
    function activity() {
      if (Date.now() >= deadline) {
        lock();
        return;
      }
      clearTimeout(timer);
      deadline = Date.now() + idle;
      timer = setTimeout(lock, idle);
    }
    async function verify() {
      const result = await Result.tryPromise(() => getSession());
      if (!signal.aborted && (result.isErr() || result.value.data?.user.id !== owner)) lock();
    }
    const poll = setInterval(verify, 60_000);
    const channel = new BroadcastChannel('snippetbox-lock');
    channel.onmessage = lock;
    window.addEventListener('focus', verify, { signal });
    window.addEventListener('pagehide', lock, { signal });
    for (const event of ['pointerdown', 'keydown', 'scroll', 'input'])
      document.addEventListener(event, activity, { capture: true, signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if ((hide && document.hidden) || Date.now() >= deadline) lock();
      },
      { signal },
    );
    return () => {
      controller.abort();
      channel.close();
      clearTimeout(timer);
      clearInterval(poll);
    };
  }, [owner, hide, lock]);
}
