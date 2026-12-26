import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import { changedLines, lineHits, passes } from './changed-lines';

const base = process.argv[2];
if (!base || !/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected the base commit SHA');
const report = lineHits(readFileSync('coverage/lcov.info', 'utf8'));
function diff(...args: Array<string>) {
  return execFileSync('git', ['--literal-pathspecs', 'diff', '--no-ext-diff', ...args], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
}
const paths = diff('--name-only', '--diff-filter=ACMRT', '-z', base, 'HEAD', '--', 'src').split(
  '\0',
);
let total = 0;
let missed = 0;
for (const file of paths) {
  if (
    !/\.[cm]?[jt]sx?$/.test(file) ||
    /\.(test|spec)\.|\.d\.ts$/.test(file) ||
    file === 'src/routeTree.gen.ts'
  )
    continue;
  const lines = report.get(file);
  if (!lines) throw new Error('Missing coverage for ' + JSON.stringify(file));
  const result = changedLines(diff('--unified=0', base, 'HEAD', '--', file), lines);
  total += result.total;
  missed += result.missing.length;
  if (result.missing.length)
    console.log('Uncovered', JSON.stringify(file), result.missing.join(', '));
}
console.log(
  total
    ? `Covered ${total - missed}/${total} changed executable lines (${((100 * (total - missed)) / total).toFixed(2)}%). Minimum 90%.`
    : 'No changed executable source lines.',
);
if (!passes(total, missed)) process.exitCode = 1;
