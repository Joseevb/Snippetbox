import { Result } from 'better-result';

import type { Entry } from './tree';

import { joinPath, maxBytes, maxEntries } from './tree';

const ignored = /^(?:\.git|node_modules|\.next|dist|\.DS_Store)$/i;
const sensitive =
  /^(?:\.ssh|id_(?:rsa|dsa|ecdsa|ed25519|xmss)(?:_sk)?|\.env(?:\..*)?|.*\.(?:pem|key))$/i;

export async function readFiles(files: Array<File>, folder: string, approve?: () => boolean) {
  const sensitiveFile = (file: File) =>
    (file.webkitRelativePath || file.name).split('/').some((part) => sensitive.test(part));
  const allowed = files.some(sensitiveFile) && approve?.();
  const selected = files.filter(
    (file) =>
      (allowed || !sensitiveFile(file)) &&
      !(file.webkitRelativePath || file.name).split('/').some((part) => ignored.test(part)),
  );
  if (!selected.length)
    return Result.err(
      'No importable files. Dependency, build, Git, environment and key files are skipped.',
    );
  if (selected.length > maxEntries || selected.reduce((sum, file) => sum + file.size, 0) > maxBytes)
    return Result.err('Select at most 500 entries and 2 MB of text.');
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const entries: Array<Entry> = [];
  for (const file of selected) {
    const path = joinPath(folder, file.webkitRelativePath || file.name);
    const result = await Result.tryPromise(async () => decoder.decode(await file.arrayBuffer()));
    if (result.isErr() || result.value.includes('\0'))
      return Result.err('Cannot read ' + path + ' as UTF-8 text. No files imported.');
    entries.push({ path, content: result.value });
  }
  return Result.ok({ entries, skipped: files.length - selected.length });
}
