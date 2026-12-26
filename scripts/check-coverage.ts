import { readFileSync } from 'node:fs';

import { changedLines, lineHits, passes } from './changed-lines';
import { sourceDiffs } from './source-diffs';

const base = process.argv[2];
if (!base || !/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected the base commit SHA');
const report = lineHits(readFileSync('coverage/lcov.info', 'utf8'));
let total = 0;
let missed = 0;
for (const { file, patch } of sourceDiffs(base)) {
  const lines = report.get(file);
  if (!lines) throw new Error('Missing coverage for ' + JSON.stringify(file));
  const result = changedLines(patch, lines);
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
