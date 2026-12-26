import { createFileRoute } from '@tanstack/react-router';

import { CodeThemeProvider } from '#/components/providers/code-theme';
import { SharedPage } from '#/features/sharing/components/shared-page';

export const Route = createFileRoute('/share')({
  head: () => ({
    meta: [
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: () => (
    <CodeThemeProvider>
      <SharedPage />
    </CodeThemeProvider>
  ),
});
