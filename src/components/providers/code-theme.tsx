import type { ReactNode } from 'react';

import { Result } from 'better-result';
import { createContext, useContext, useEffect, useState } from 'react';

import type { CodeTheme } from '#/lib/code-themes';

import { isCodeTheme } from '#/lib/code-themes';

const key = 'snippetbox.code-theme';
const ThemeContext = createContext<{ theme: CodeTheme; choose: (name: string) => void }>({
  theme: 'github-dark',
  choose: () => {},
});
export function CodeThemeProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [theme, setTheme] = useState<CodeTheme>('github-dark');
  useEffect(() => {
    const saved = Result.try(() => localStorage.getItem(key)).unwrapOr(null);
    if (isCodeTheme(saved)) setTheme(saved);
  }, []);
  function choose(name: string) {
    if (!isCodeTheme(name)) return;
    setTheme(name);
    Result.try(() => localStorage.setItem(key, name));
  }
  return <ThemeContext.Provider value={{ theme, choose }}>{children}</ThemeContext.Provider>;
}
export const useCodeTheme = () => useContext(ThemeContext);
