import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const local = parseEnv(readFileSync(new URL('../.env.local', import.meta.url), 'utf8'));
const server = local['SNIPPETBOX_URL'] || local['BETTER_AUTH_URL'];
if (!server) throw new Error('Set SNIPPETBOX_URL or BETTER_AUTH_URL in .env.local');

const manifest = fileURLToPath(new URL('../cli/Cargo.toml', import.meta.url));
const result = spawnSync(
  'cargo',
  ['run', '--quiet', '--locked', '--manifest-path', manifest, '--', ...process.argv.slice(2)],
  {
    stdio: 'inherit',
    env: { ...process.env, SNIPPETBOX_URL: server },
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
