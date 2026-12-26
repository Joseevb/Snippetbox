import { expect, it } from 'vite-plus/test';

import { addEntries, moveEntry, savedTreeSchema, treeSchema } from './tree';
import { readFiles } from './upload';

it('builds folders and moves the whole subtree without altering siblings', () => {
  const tree = addEntries(
    [],
    [
      { path: 'form/fields/a.ts', content: 'x' },
      { path: 'forms/b.ts', content: '' },
    ],
  );
  expect(tree.success).toBe(true);
  const moved = moveEntry(tree.data ?? [], 'form', 'controls');
  expect(moved.data?.map((item) => item.path)).toEqual([
    'controls',
    'controls/fields',
    'controls/fields/a.ts',
    'forms',
    'forms/b.ts',
  ]);
  expect(moveEntry(tree.data ?? [], 'form', 'forms').success).toBe(false);
});
it('rejects unsafe paths, duplicates and files used as directories', () => {
  for (const path of ['../test', '/root', 'a//b', 'C:\\bad', './file', 'folder/..', 'bad\0name']) {
    expect(addEntries([], [{ path, content: 'x' }]).success).toBe(false);
  }
  const file = { path: 'a', content: '' };
  expect(addEntries([file], [file]).success).toBe(false);
  expect(addEntries([file], [{ path: 'a/b', content: '' }]).success).toBe(false);
  expect(savedTreeSchema.safeParse([{ path: 'empty', content: null }]).success).toBe(false);
  expect(treeSchema.safeParse([{ path: 'big', content: 'é'.repeat(1_000_001) }]).success).toBe(
    false,
  );
});
it('preserves UTF-8 content and skips sensitive upload names', async () => {
  const result = await readFiles(
    [new File(['é\r\n'], 'test.ts'), new File(['private'], '.env.local')],
    'form',
  );
  expect(result.isOk() && result.value).toEqual({
    entries: [{ path: 'form/test.ts', content: 'é\r\n' }],
    skipped: 1,
  });
  expect((await readFiles([new File([new Uint8Array([255])], 'binary')], '')).isErr()).toBe(true);
});
