import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';

import { auth, canChangeEmail, enabledProviders } from '#/lib/auth';

async function resolveSession() {
  const headers = getRequestHeaders();

  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  const { id, name, email, emailVerified, image } = session.user;
  return { user: { id, name, email, emailVerified, image: image ?? null }, canChangeEmail };
}
export const getServerSession = createServerFn({ method: 'GET' }).handler(resolveSession);
export const getAccount = createServerFn({ method: 'GET' }).handler(async () => {
  const session = await resolveSession();
  if (!session) return null;
  const accounts = await auth.api.listUserAccounts({ headers: getRequestHeaders() });
  return { ...session, providers: accounts.map((account) => account.providerId) };
});
export const getEnabledProviders = createServerFn({ method: 'GET' }).handler(
  () => enabledProviders,
);
