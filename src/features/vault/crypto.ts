import type { SecretPayload, VaultEnvelope } from './envelopes';

const encoder = new TextEncoder();
const random = (size: number) => crypto.getRandomValues(new Uint8Array(size));

function encode(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
const decode = (encoded: string) => Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
const importKey = (raw: Uint8Array<ArrayBuffer>) =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

// Envelope version 1 fixes these parameters. Never accept server-selected work factors.
async function derive(password: string, salt: string) {
  const { argon2id } = await import('hash-wasm');
  const raw = await argon2id({
    password,
    salt: decode(salt),
    iterations: 3,
    parallelism: 4,
    memorySize: 65536,
    hashLength: 32,
    outputType: 'binary',
  });
  const key = await importKey(new Uint8Array(raw));
  raw.fill(0);
  return key;
}

function params(iv: string, context: Array<string>) {
  return {
    name: 'AES-GCM',
    iv: decode(iv),
    additionalData: encoder.encode(JSON.stringify(['snippetbox', 1, ...context])),
  };
}
async function seal(key: CryptoKey, bytes: Uint8Array<ArrayBuffer>, ...context: Array<string>) {
  const iv = encode(random(12));
  const encrypted = await crypto.subtle.encrypt(params(iv, context), key, bytes);
  return { iv, data: encode(new Uint8Array(encrypted)) };
}
async function open(key: CryptoKey, box: { iv: string; data: string }, ...context: Array<string>) {
  return new Uint8Array(
    await crypto.subtle.decrypt(params(box.iv, context), key, decode(box.data)),
  );
}

async function protect(
  owner: string,
  password: string,
  raw: Uint8Array<ArrayBuffer>,
  useRecovery: boolean,
) {
  const salt = encode(random(16));
  const recoveryKey = useRecovery ? random(32) : null;
  const envelope: VaultEnvelope = {
    version: 1,
    salt,
    password: await seal(await derive(password, salt), raw, owner, 'password'),
    recovery: recoveryKey ? await seal(await importKey(recoveryKey), raw, owner, 'recovery') : null,
  };
  const key = await importKey(raw);
  raw.fill(0);
  const recovery = recoveryKey ? encode(recoveryKey) : null;
  recoveryKey?.fill(0);
  return { key, envelope, recovery };
}
export function createVault(owner: string, password: string, recovery: boolean) {
  return protect(owner, password, random(32), recovery);
}
export async function unlock(owner: string, envelope: VaultEnvelope, password: string) {
  const raw = await open(
    await derive(password, envelope.salt),
    envelope.password,
    owner,
    'password',
  );
  const key = await importKey(raw);
  raw.fill(0);
  return key;
}
export async function changePassword(
  owner: string,
  envelope: VaultEnvelope,
  credential: string,
  password: string,
  viaRecovery: boolean,
  recovery: boolean,
) {
  let raw;
  if (viaRecovery) {
    if (!envelope.recovery) throw new Error('Recovery unavailable');
    raw = await open(
      await importKey(decode(credential.trim())),
      envelope.recovery,
      owner,
      'recovery',
    );
  } else
    raw = await open(await derive(credential, envelope.salt), envelope.password, owner, 'password');
  return protect(owner, password, raw, recovery);
}

export async function encryptSecret(
  key: CryptoKey,
  owner: string,
  id: string,
  value: string,
): Promise<SecretPayload> {
  const raw = random(32);
  const contentKey = await importKey(raw);
  const wrapped = await seal(key, raw, owner, id, 'key');
  raw.fill(0);
  return {
    version: 1,
    key: wrapped,
    body: await seal(contentKey, encoder.encode(value), owner, id, 'content'),
  };
}
export async function decryptSecret(
  key: CryptoKey,
  owner: string,
  id: string,
  payload: SecretPayload,
) {
  const raw = await open(key, payload.key, owner, id, 'key');
  const contentKey = await importKey(raw);
  raw.fill(0);
  const bytes = await open(contentKey, payload.body, owner, id, 'content');
  const text = new TextDecoder().decode(bytes);
  bytes.fill(0);
  return text;
}
