import { expect, it } from 'vite-plus/test';

import { changePassword, createVault, decryptSecret, encryptSecret, unlock } from './crypto';
import { payloadSchema, vaultSchema } from './envelopes';

it('binds ciphertext to its user, record and key and rejects tampering', async () => {
  const { key, envelope } = await createVault('alice', 'vault password', false);
  expect(key.extractable).toBe(false);
  expect(envelope.recovery).toBeNull();
  const plain = JSON.stringify({
    title: 'production secret',
    files: [{ path: 'secret.env', content: '123' }],
  });
  const payload = payloadSchema.parse(await encryptSecret(key, 'alice', 'one', plain));
  expect(JSON.stringify(payload)).not.toContain('secret');
  expect(await decryptSecret(key, 'alice', 'one', payload)).toBe(plain);
  await expect(decryptSecret(key, 'bob', 'one', payload)).rejects.toThrow();
  await expect(decryptSecret(key, 'alice', 'two', payload)).rejects.toThrow();
  const second = await encryptSecret(key, 'alice', 'one', plain);
  expect(second.key).not.toEqual(payload.key);
  await expect(
    decryptSecret(key, 'alice', 'one', { ...payload, body: second.body }),
  ).rejects.toThrow();
  expect(payloadSchema.safeParse({ ...payload, title: 'leak' }).success).toBe(false);
});
it('rotates unlock credentials and recovery keys without replacing content keys', async () => {
  const first = await createVault('alice', 'first passphrase', true);
  const env = vaultSchema.parse(first.envelope);
  const payload = await encryptSecret(first.key, 'alice', 'id', 'original');
  await expect(unlock('alice', env, 'wrong')).rejects.toThrow();
  await expect(unlock('bob', env, 'first passphrase')).rejects.toThrow();
  const changed = await changePassword(
    'alice',
    env,
    'first passphrase',
    'next passphrase',
    false,
    true,
  );
  await expect(
    changePassword('alice', changed.envelope, first.recovery!, 'lost', true, true),
  ).rejects.toThrow();
  const recovered = await changePassword(
    'alice',
    changed.envelope,
    changed.recovery!,
    'final passphrase',
    true,
    true,
  );
  const key = await unlock('alice', recovered.envelope, 'final passphrase');
  expect(await decryptSecret(key, 'alice', 'id', payload)).toBe('original');
}, 20000);
