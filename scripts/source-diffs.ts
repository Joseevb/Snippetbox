import { execFileSync } from 'node:child_process';

function isSource(path: string) {
  return (
    /\.[cm]?[jt]sx?$/.test(path) &&
    !/\.(test|spec)\.|\.d\.ts$/.test(path) &&
    path !== 'src/routeTree.gen.ts'
  );
}

export function* sourceDiffs(base: string, cwd = process.cwd()) {
  function diff(...args: Array<string>) {
    return execFileSync('git', ['--literal-pathspecs', 'diff', '--no-ext-diff', ...args], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    });
  }

  const fields = diff(
    '--name-status',
    '--find-renames',
    '--diff-filter=AMRT',
    '-z',
    base,
    'HEAD',
    '--',
    'src',
  ).split('\0');
  // Git emits status, old path, new path for renames and just status, path otherwise.
  for (let i = 0; i < fields.length - 1;) {
    const status = fields[i++]!;
    const previous = status.startsWith('R') ? fields[i++] : undefined;
    const file = fields[i++]!;
    if (!isSource(file)) continue;

    // Compare the blobs directly so the destination path cannot filter out the original.
    // Moving excluded code into production still counts as a new source file.
    const patch =
      previous && isSource(previous)
        ? diff('--unified=0', base + ':' + previous, 'HEAD:' + file)
        : diff('--unified=0', base, 'HEAD', '--', file);
    yield { file, patch };
  }
}
