import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), 'scanner-guard-package-'));
const cache = join(temporary, 'npm-cache');
const npm = (args, cwd) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args, '--cache', cache], {
    cwd,
    encoding: 'utf8',
    timeout: 60_000,
  });

try {
  // npm 11 returns an array; npm 12 keys the result by package name.
  const result = JSON.parse(npm(['pack', '--ignore-scripts', '--json', '--pack-destination', temporary], root));
  const [packed] = Array.isArray(result) ? result : Object.values(result);
  writeFileSync(join(temporary, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  npm(
    [
      'install',
      join(temporary, packed.filename),
      '--offline',
      '--ignore-scripts',
      '--no-package-lock',
      '--no-audit',
      '--no-fund',
    ],
    temporary
  );
  assert.equal(existsSync(join(temporary, 'node_modules/fastify')), false);

  const assertions = `
    assert.equal(guard.isScannerPath('/.env'), true);
    assert.equal(guard.isScannerPath('/wordpress-guide'), false);
    assert.equal(typeof guard.fastifyScannerGuard, 'function');
    assert.deepEqual(Object.keys(guard).sort(), ['fastifyScannerGuard', 'isScannerPath', 'scannerGuard']);
    let ended = false;
    const response = { end() { ended = true; } };
    guard.scannerGuard()({ url: '/.env' }, response, () => assert.fail('must block'));
    assert.equal(response.statusCode, 404);
    assert.equal(ended, true);
  `;
  writeFileSync(
    join(temporary, 'consumer.mjs'),
    `import assert from 'node:assert/strict';
     import * as guard from '@labnol/scanner-guard';
     ${assertions}`
  );
  execFileSync(process.execPath, ['consumer.mjs'], { cwd: temporary, stdio: 'inherit', timeout: 10_000 });

  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major > 22 || (major === 22 && minor >= 12) || (major === 20 && minor >= 19)) {
    writeFileSync(
      join(temporary, 'consumer.cjs'),
      `const assert = require('node:assert/strict');
       const guard = require('@labnol/scanner-guard');
       ${assertions}`
    );
    execFileSync(process.execPath, ['consumer.cjs'], { cwd: temporary, stdio: 'inherit', timeout: 10_000 });
    console.log('Packed package: ESM and CommonJS imports passed.');
  } else {
    console.log('Packed package: ESM import passed; this Node version does not support require(ESM).');
  }

  // No framework is installed here: declarations must work for standalone Node/Fetch consumers too.
  writeFileSync(
    join(temporary, 'consumer.ts'),
    `import { isScannerPath, scannerGuard, fastifyScannerGuard } from '@labnol/scanner-guard';
     const matched: boolean = isScannerPath('/.env');
     scannerGuard({ onBlock: async (request) => { request.socket.remoteAddress; } });
     const options: Parameters<typeof fastifyScannerGuard>[1] = {
       onBlock(request) { const ip: string = request.ip; void ip; }
     };
     void [matched, options];`
  );
  execFileSync(
    process.execPath,
    [
      join(root, 'node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--strict',
      '--target',
      'ES2022',
      '--module',
      'NodeNext',
      '--types',
      'node',
      '--typeRoots',
      join(root, 'node_modules/@types'),
      'consumer.ts',
    ],
    { cwd: temporary, stdio: 'inherit', timeout: 60_000 }
  );
  console.log('Packed package: standalone TypeScript consumer passed.');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
