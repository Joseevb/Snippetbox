import { ScriptOnce } from '@tanstack/react-router';
import { Result } from 'better-result';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

type Theme = 'dark' | 'light' | 'system';
type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

function getThemeScript(storageKey: string, defaultTheme: Theme) {
  const key = JSON.stringify(storageKey);
  const fallback = JSON.stringify(defaultTheme);

  return `(function(){Promise.resolve().then(function(){return localStorage.getItem(${key})}).then(apply, function(){apply(${fallback})});function apply(t){if(t!=='light'&&t!=='dark'&&t!=='system'){t=${fallback}}var d=matchMedia('(prefers-color-scheme: dark)').matches;var r=t==='system'?(d?'dark':'light'):t;var e=document.documentElement;e.classList.add(r);e.style.colorScheme=r}})();`;
}

const ThemeProviderContext = createContext<ThemeProviderState>({
  theme: 'system',
  setTheme: () => {},
});

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');

  const systemTheme = globalThis.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';

  const resolved = theme === 'system' ? systemTheme : theme;

  root.classList.add(resolved);
  root.style.colorScheme = resolved;
}

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = 'theme',
}: Readonly<ThemeProviderProps>) {
  const [themeState, setThemeState] = useState<Theme>(defaultTheme);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = Result.try(() => localStorage.getItem(storageKey)).unwrapOr(null);
    setThemeState(
      stored === 'light' || stored === 'dark' || stored === 'system' ? stored : defaultTheme,
    );
    setMounted(true);
  }, [defaultTheme, storageKey]);

  useEffect(() => {
    if (!mounted) return;
    applyTheme(themeState);
  }, [themeState, mounted]);

  useEffect(() => {
    if (!mounted || themeState !== 'system') return;

    const media = globalThis.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [themeState, mounted]);

  const setTheme = useCallback(
    (next: Theme) => {
      Result.try(() => localStorage.setItem(storageKey, next));
      setThemeState(next);
    },
    [storageKey],
  );

  const props = useMemo(() => ({ theme: themeState, setTheme }), [themeState, setTheme]);

  return (
    <ThemeProviderContext value={props}>
      <ScriptOnce>{getThemeScript(storageKey, defaultTheme)}</ScriptOnce>
      {children}
    </ThemeProviderContext>
  );
}

export const useTheme = () => useContext(ThemeProviderContext);
