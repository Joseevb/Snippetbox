import { createFileRoute } from '@tanstack/react-router';

import { exchange } from '#/features/cli/server/oauth';

export const Route = createFileRoute('/api/v1/token')({
  server: { handlers: { POST: ({ request }) => exchange(request) } },
});
