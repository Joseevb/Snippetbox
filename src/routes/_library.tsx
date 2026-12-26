import { Outlet, createFileRoute } from '@tanstack/react-router';

import { CodeThemeProvider } from '#/components/providers/code-theme';
import { loadLibrary } from '#/features/dashboard/lib/load-library';
import { LibraryProvider } from '#/features/dashboard/library-provider';
import { VaultProvider } from '#/features/vault/vault-provider';

export const Route = createFileRoute('/_library')({
  loader: loadLibrary,
  gcTime: 0,
  preload: false,
  component: LibraryLayout,
});

function LibraryLayout() {
  const initial = Route.useLoaderData();
  return (
    <LibraryProvider key={initial.user?.id ?? 'guest'} initial={initial}>
      <CodeThemeProvider>
        <VaultProvider>
          <Outlet />
        </VaultProvider>
      </CodeThemeProvider>
    </LibraryProvider>
  );
}
