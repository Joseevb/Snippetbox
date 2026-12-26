import type { readVault } from './server/vault.functions';

import { changePassword, createVault, unlock } from './crypto';
import { writeVault } from './server/vault.functions';

export type VaultRecord = Awaited<ReturnType<typeof readVault>>;
export type Session = { key: CryptoKey; revision: number; hide: boolean };

export async function accessVault(
  userId: string,
  record: VaultRecord,
  form: FormData,
  changing: boolean,
  recovering: boolean,
) {
  const credential = String(form.get('credential') ?? '');
  const hide = form.has('hide');
  if (record && !changing && !recovering) {
    return {
      key: await unlock(userId, record.envelope, credential),
      revision: record.revision,
      hide,
      recovery: null,
    };
  }
  const password = String(form.get('password') ?? '');
  if (password.length < 12 || password !== form.get('confirm')) throw new Error('Invalid password');
  const backup = form.has('backup');
  const result = record
    ? await changePassword(
        userId,
        record.envelope,
        recovering ? credential.trim() : credential,
        password,
        recovering,
        backup,
      )
    : await createVault(userId, password, backup);
  const revision = await writeVault({
    data: { userId, previous: record?.revision ?? null, envelope: result.envelope },
  });
  return { key: result.key, revision, hide, recovery: result.recovery };
}
