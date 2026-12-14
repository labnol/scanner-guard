import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { isScannerPath } from '../src/index.js';

// The 454 distinct paths two scanners asked a production site for over two days
const LOGGED = readFileSync(new URL('fixtures/scanner-paths.txt', import.meta.url), 'utf8')
  .trim()
  .split('\n');

const SCANNER = [
  '/.env',
  '/2023/.env',
  '/.git/config',
  '/.github/workflows/main.yml',
  '/.aws/credentials',
  '/wp-login.php',
  '/webroot/index.php/_environment',
  '/wp-admin/',
  '/phpinfo',
  '/wordpress',
  '/wordpress/',
  '/phpmyadmin',
  '/_profiler',
  '/_ignition',
  '/_profiler/phpinfo',
  '/actuator/env',
  '/cgi-bin/test.cgi',
  '/backup.sql',
  '/terraform.tfstate',
  '/id_rsa',
  '/node_modules/',
  '/Dockerfile',
];

// The least of the logged scanner paths each mode must block: default lets .json and .yml through, which many apps serve
const MIN_BLOCKED_DEFAULT = 0.65;
const MIN_BLOCKED_STRICT = 0.9;

// A crafted 100,000-character URL must match well within one request's budget: no regex backtracking
const LONG_URL_BUDGET_MS = 50;

// Paths a typical app serves, which neither mode may block
const APP = readFileSync(new URL('fixtures/app-paths.txt', import.meta.url), 'utf8')
  .trim()
  .split('\n');

// Served by many apps: allowed by default, blocked in strict mode
const DATA = ['/sitemap.xml', '/manifest.json', '/api/data.json', '/feed.xml', '/settings/credentials', '/vendor/42'];

describe('isScannerPath', () => {
  it('blocks scanner paths in both modes', () => {
    assert.deepEqual(
      SCANNER.filter((url) => !isScannerPath(url)),
      []
    );
    assert.deepEqual(
      SCANNER.filter((url) => !isScannerPath(url, { strict: true })),
      []
    );
  });

  it("leaves an app's own paths alone in both modes", () => {
    assert.deepEqual(
      APP.filter((url) => isScannerPath(url)),
      []
    );
    assert.deepEqual(
      APP.filter((url) => isScannerPath(url, { strict: true })),
      []
    );
  });

  it('leaves data and config files to strict mode', () => {
    assert.deepEqual(
      DATA.filter((url) => isScannerPath(url)),
      []
    );
    assert.deepEqual(
      DATA.filter((url) => !isScannerPath(url, { strict: true })),
      []
    );
  });

  it('catches most of what real scanners sent', () => {
    const blocked = (options) => LOGGED.filter((url) => isScannerPath(url, options)).length / LOGGED.length;
    assert.ok(blocked() > MIN_BLOCKED_DEFAULT, `default mode blocked ${blocked()}`);
    assert.ok(blocked({ strict: true }) > MIN_BLOCKED_STRICT, `strict mode blocked ${blocked({ strict: true })}`);
  });

  it('reads encoded paths, and blocks ones that cannot be decoded', () => {
    assert.equal(isScannerPath('/%2eenv'), true);
    assert.equal(isScannerPath('/caf%C3%A9'), false);
    assert.equal(isScannerPath('/%E0%A4%A'), true);
    assert.equal(isScannerPath('/.well-known/%2e%2e%ZZ/.env'), true);
  });

  it('reads full URLs, as a Fetch API request has them', () => {
    assert.equal(isScannerPath('https://example.com/.env'), true);
    assert.equal(isScannerPath('https://example.com/wp-login.php?redirect=1'), true);
    assert.equal(isScannerPath(new Request('https://example.com/2023/.env').url), true);
    assert.equal(isScannerPath('https://example.com'), false);
    assert.equal(isScannerPath('https://example.com/api/users/42'), false);
  });

  it('is not fooled by case, extra slashes or dot-dot segments', () => {
    assert.equal(isScannerPath('/WP-LOGIN.PHP'), true);
    assert.equal(isScannerPath('/.ENV'), true);
    assert.equal(isScannerPath('///.env'), true);
    assert.equal(isScannerPath('/static/../.env'), true);
  });

  it('stays fast on a long crafted URL', () => {
    const url = `/${'a/'.repeat(50_000)}${'.'.repeat(50_000)}x`;
    const start = performance.now();
    isScannerPath(url, { strict: true });
    assert.ok(performance.now() - start < LONG_URL_BUDGET_MS);
  });

  it('blocks .. segments before the allow and /.well-known/ checks', () => {
    assert.equal(isScannerPath('/.well-known/../.env'), true);
    assert.equal(isScannerPath('/.well-known/%2e%2e/.env'), true);
    assert.equal(isScannerPath('/.config/../.env', { allow: ['/.config/'] }), true);
    assert.equal(isScannerPath('/docs/../api'), true);
    assert.equal(isScannerPath('/.well-known/..\\.env'), true);
    assert.equal(isScannerPath('/.well-known/..;/.env'), true);
    assert.equal(isScannerPath('/.well-known/security.txt'), false);
    assert.equal(isScannerPath('/files/report..final.pdf'), false); // two dots inside a name, not a segment
  });

  it('keeps malformed encoding blocked despite allow, and well-known exempt from custom rules', () => {
    assert.equal(isScannerPath('/%ZZ', { allow: [/^\//] }), true);
    assert.equal(isScannerPath('/.well-known/security.txt', { block: ['/.well-known/'] }), false);
  });

  it('ignores the query string and fragment', () => {
    assert.equal(isScannerPath('/search?file=.env'), false);
    assert.equal(isScannerPath('/page#.env'), false);
  });

  it('blocks your own paths too, and allow still wins', () => {
    const options = { block: ['/graphql', '/debug/', /^\/swagger/], allow: ['/debug/health'] };
    assert.equal(isScannerPath('/graphql', options), true);
    assert.equal(isScannerPath('/debug/pprof/', options), true);
    assert.equal(isScannerPath('/swagger-ui.html', options), true);
    assert.equal(isScannerPath('/debug/health', options), false);
    assert.equal(isScannerPath('/graphql'), false);
  });

  it('lets allowed paths through: exact, under a folder, or by pattern', () => {
    const options = { strict: true, allow: ['/sitemap.xml', '/.config/', /^\/data\/.+\.json$/] };
    assert.equal(isScannerPath('/sitemap.xml', options), false);
    assert.equal(isScannerPath('/sitemap.xml.gz', options), true);
    assert.equal(isScannerPath('/.config/app.yml', options), false);
    assert.equal(isScannerPath('/data/report.json', options), false);
    assert.equal(isScannerPath('/.env', options), true);
  });

  it('matches global and sticky expressions independently without changing lastIndex', () => {
    for (const flags of ['g', 'y', 'gy']) {
      const allow = new RegExp('^/export\\.json$', flags);
      const block = new RegExp('^/debug$', flags);
      allow.lastIndex = 3;
      block.lastIndex = 2;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        assert.equal(isScannerPath('/export.json', { strict: true, allow: [allow] }), false);
        assert.equal(isScannerPath('/debug', { block: [block] }), true);
        assert.equal(isScannerPath('/other', { block: [block] }), false);
        assert.equal(allow.lastIndex, 3);
        assert.equal(block.lastIndex, 2);
      }
    }
    const sticky = /debug/y;
    sticky.lastIndex = 1;
    assert.equal(isScannerPath('/debug', { block: [sticky] }), false);
    assert.equal(sticky.lastIndex, 1);
    assert.equal(isScannerPath('/debug', { block: [/debug/g] }), true);
  });
});
