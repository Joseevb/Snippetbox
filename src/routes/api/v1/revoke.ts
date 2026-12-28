import { createFileRoute } from '@tanstack/react-router';

import { logout } from '#/features/cli/server/tokens';

export const Route = createFileRoute('/api/v1/revoke')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        await logout(request.headers.get('authorization'));
        return new Response(null, { status: 204 });
      },
    },
  },
});
