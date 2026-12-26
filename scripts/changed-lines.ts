// LCOV reports executable line numbers and hit counts, including zeros for untested files.
export function lineHits(report: string) {
  const files = new Map<string, Map<number, number>>();
  let lines: Map<number, number> | undefined;
  for (const entry of report.split(/\r?\n/)) {
    if (entry.startsWith('SF:')) {
      const file = entry.slice(3);
      lines = files.get(file) ?? new Map<number, number>();
      files.set(file, lines);
    }
    if (entry.startsWith('DA:') && lines) {
      const [line, hits] = entry.slice(3).split(',').map(Number);
      if (!line || hits === undefined || !Number.isFinite(hits))
        throw new Error('Invalid LCOV entry');
      lines.set(line, (lines.get(line) ?? 0) + hits);
    }
  }
  if (!files.size) throw new Error('Empty coverage report');
  return files;
}

export function changedLines(diff: string, lines: ReadonlyMap<number, number>) {
  const missing: Array<number> = [];
  let total = 0;
  // With zero context each right-hand range contains only added or modified lines.
  for (const match of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(match[1]);
    const count = Number(match[2] ?? 1);
    for (let n = start; n < start + count; n++) {
      if (!lines.has(n)) continue;
      total++;
      if (!lines.get(n)) missing.push(n);
    }
  }
  return { total, missing };
}

export const passes = (total: number, missed: number) => missed * 10 <= total;
