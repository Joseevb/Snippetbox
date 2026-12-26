import { useEffect, useRef } from 'react';

export function useShortcuts(disabled: boolean, onCreate: () => void) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        disabled ||
        document.querySelector('[role=alertdialog],[role=dialog]')
      )
        return;
      if (event.key === 'p') {
        event.preventDefault();
        input.current?.select();
      }
      if (event.key === 'k') {
        event.preventDefault();
        onCreate();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [disabled, onCreate]);
  return input;
}
