import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';

import { isScannerPath } from '../src/index.js';

const fixture = (name) =>
  readFileSync(new URL(`../tests/fixtures/${name}.txt`, import.meta.url), 'utf8')
    .trim()
    .split('\n');
const scanners = fixture('scanner-paths');
const app = fixture('app-paths');
// Equal numbers of scanner and legitimate requests; cycle the smaller legitimate fixture.
const mixed = scanners.flatMap((path, index) => [path, app[index % app.length]]);
const warmup = 100_000;
const iterations = 1_000_000;
const rounds = 7;
let checksum = 0;

const measure = (paths, options, count) => {
  const start = performance.now();
  for (let index = 0; index < count; index += 1) {
    checksum += Number(isScannerPath(paths[index % paths.length], options));
  }
  return ((performance.now() - start) * 1000) / count;
};

console.log(`${process.version}; ${process.platform}/${process.arch}; ${cpus()[0]?.model}`);
console.log(`${scanners.length} scanner paths; ${app.length} app paths; a 50/50 request mix.`);
console.log(
  `${warmup.toLocaleString()} warm-up calls; ${rounds} rounds of ${iterations.toLocaleString()} measured calls.`
);

const rows = [];
for (const strict of [false, true]) {
  const options = { strict };
  measure(mixed, options, warmup);
  const samples = Array.from({ length: rounds }, () => measure(mixed, options, iterations)).sort((a, b) => a - b);
  rows.push({
    mode: strict ? 'strict' : 'default',
    'min µs/request': samples[0].toFixed(3),
    'median µs/request': samples[Math.floor(rounds / 2)].toFixed(3),
    'max µs/request': samples.at(-1).toFixed(3),
    'scanner paths matched': `${scanners.filter((path) => isScannerPath(path, options)).length}/${scanners.length}`,
    'app paths matched': `${app.filter((path) => isScannerPath(path, options)).length}/${app.length}`,
  });
}
console.table(rows);

const longPath = `/${'a/'.repeat(50_000)}${'.'.repeat(50_000)}x`;
measure([longPath], { strict: true }, 100);
const longSamples = Array.from({ length: rounds }, () => measure([longPath], { strict: true }, 100)).sort(
  (a, b) => a - b
);
console.log(
  `Crafted ${longPath.length.toLocaleString()}-character path: ${(longSamples[Math.floor(rounds / 2)] / 1000).toFixed(3)} ms/request median.`
);
console.log(`Checksum: ${checksum}. Timings measure the matcher, excluding HTTP and reporting callbacks.`);
