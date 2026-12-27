import { createFileRoute } from '@tanstack/react-router';

import { authenticate, revoke } from '#/features/cli/server/tokens';

export const Route = createFileRoute('/api/v1/revoke')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const grant = await authenticate(request.headers.get('authorization'));
        if (grant) await revoke(grant.userId, grant.id);
        return new Response(null, { status: 204 });
      },
    },
  },
});
