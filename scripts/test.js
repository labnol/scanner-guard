import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Older Node releases do not expand test globs; resolve the files without relying on a particular shell.
const directory = new URL('../tests/', import.meta.url);
const files = readdirSync(directory)
  .filter((name) => name.endsWith('.test.js'))
  .map((name) => fileURLToPath(new URL(name, directory)));
const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
