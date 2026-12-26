import { expect, it } from 'vite-plus/test';

import { readFiles } from '#/features/snippets/files/upload';
import {
  snippetFormSchema,
  snippetInsertSchema,
  snippetUpdateSchema,
} from '#/features/snippets/schemas/snippet.schema';

import { payloadSchema } from './envelopes';

it('disallows classification in ordinary writes', () => {
  const fields = {
    title: 'test',
    code: 'test',
    description: null,
    language: 'plaintext',
    files: [],
  };
  expect(snippetInsertSchema.safeParse(fields).success).toBe(true);
  for (const secret of [true, false]) {
    expect(snippetInsertSchema.safeParse({ ...fields, secret }).success).toBe(false);
    expect(snippetFormSchema.safeParse({ ...fields, collectionIds: [], secret }).success).toBe(
      false,
    );
    expect(snippetUpdateSchema.safeParse({ title: 'changed', secret }).success).toBe(false);
  }
});
it('requires explicit approval for sensitive files and always excludes Git', async () => {
  const files = ['.env.local', 'server.pem', 'tls.key', 'id_rsa', 'id_ed25519', '.git'].map(
    (name) => new File(['test'], name),
  );
  expect((await readFiles(files, '')).isErr()).toBe(true);
  expect((await readFiles(files, '', () => false)).isErr()).toBe(true);
  const approved = await readFiles(files, '', () => true);
  expect(approved.isOk() && approved.value.entries.map((e) => e.path)).toEqual([
    '.env.local',
    'server.pem',
    'tls.key',
    'id_rsa',
    'id_ed25519',
  ]);
});
it('rejects oversized ciphertext and unknown envelope versions', () => {
  const key = { iv: 'A'.repeat(16), data: 'A'.repeat(64) };
  expect(payloadSchema.safeParse({ version: 2, key, body: key }).success).toBe(false);
  expect(
    payloadSchema.safeParse({ version: 1, key, body: { ...key, data: 'A'.repeat(6000004) } })
      .success,
  ).toBe(false);
});
