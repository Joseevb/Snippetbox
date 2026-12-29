import type { ReactNode } from 'react';

import { Link } from '@tanstack/react-router';
import { CodeXml } from 'lucide-react';

export function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main className="dark flex min-h-dvh min-w-0 flex-1 flex-col items-center justify-center bg-toolbar px-4 py-8 text-ink">
      <div className="grid w-full max-w-md gap-5">
        <Link to="/" className="flex items-center gap-2 justify-self-center text-lg font-semibold">
          <CodeXml className="size-8 rounded-lg bg-mint p-1.5 text-editor" />
          snippetbox
        </Link>
        {children}
      </div>
    </main>
  );
}
