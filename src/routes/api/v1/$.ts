import { createFileRoute } from '@tanstack/react-router';

import { cliRequest } from '#/features/cli/server/api';

export const Route = createFileRoute('/api/v1/$')({
  server: { handlers: { GET: ({ request }) => cliRequest(request) } },
});
