import { expect, it } from 'vite-plus/test';

import { changedLines, lineHits, passes } from './changed-lines';

it('counts changed executable lines including zero-hit files and ignores deletions', () => {
  const report = lineHits(
    'SF:src/a.ts\nDA:1,0\nDA:2,3\nDA:4,0\nDA:6,0\nend_of_record\nSF:src/b.ts\nDA:1,0',
  );
  const diff = '@@ -2 +2 @@\n@@ -3,0 +3,2 @@ fn\n@@ -6,2 +6,0 @@';
  expect(changedLines(diff, report.get('src/a.ts')!)).toEqual({ total: 2, missing: [4] });
  expect(changedLines('@@ -0,0 +1 @@', report.get('src/b.ts')!)).toEqual({
    total: 1,
    missing: [1],
  });
  expect(() => lineHits('')).toThrow();
});
it('enforces 90% without rounding and accepts empty changes', () => {
  expect(passes(10, 1)).toBe(true);
  expect(passes(99999, 10000)).toBe(false);
  expect(passes(0, 0)).toBe(true);
});
