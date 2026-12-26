import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, onTestFinished } from 'vite-plus/test';

import { changedLines } from './changed-lines';
import { sourceDiffs } from './source-diffs';

function renamedFile(edit: boolean) {
  const cwd = mkdtempSync(join(tmpdir(), 'snippetbox-coverage-'));
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args: Array<string>) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.com',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd },
    );
  git('init', '-q');
  mkdirSync(join(cwd, 'src'));
  const original = join(cwd, 'src/old name.ts');
  const file = 'src/new name.ts';
  const lines = Array.from({ length: 20 }, (_, i) => 'export const value' + i + ' = 0;');
  writeFileSync(original, lines.join('\n') + '\n');
  git('add', 'src');
  git('commit', '-qm', 'base');
  renameSync(original, join(cwd, file));
  if (edit) {
    lines[4] = 'export const value4 = 1;';
    writeFileSync(join(cwd, file), lines.join('\n') + '\n');
  }
  writeFileSync(join(cwd, 'src/other.ts'), 'export const other = 1;\n');
  git('add', 'src');
  git('commit', '-qm', 'rename');
  const changes = Array.from(sourceDiffs('HEAD^', cwd));
  expect(changes.map((change) => change.file).sort()).toEqual([file, 'src/other.ts']);
  const renamed = changes.find((change) => change.file === file)!;
  return changedLines(renamed.patch, new Map(lines.map((_, i) => [i + 1, 0])));
}

it('ignores uncovered lines in a pure rename', () => {
  expect(renamedFile(false)).toEqual({ total: 0, missing: [] });
});
it('counts only the modified destination line in a rename with edits', () => {
  expect(renamedFile(true)).toEqual({ total: 1, missing: [5] });
});
