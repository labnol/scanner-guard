import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, describe, it } from 'node:test';

import express from 'express';

import { scannerGuard } from '../src/index.js';

// Starts a server on a free port and returns its base URL
const listen = (server) =>
  new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, () => resolve(`http://localhost:${server.address().port}`));
  });

describe('scannerGuard with Express', () => {
  let server;
  let base;
  let reached = 0;

  before(async () => {
    const app = express();
    app.use(scannerGuard());
    app.use((_req, _res, next) => {
      reached += 1;
      next();
    });
    app.get('/', (_req, res) => res.send('home'));
    const router = express.Router();
    router.use(scannerGuard());
    router.get('/status', (_req, res) => res.send('ok'));
    app.use('/api', router);
    server = createServer(app);
    base = await listen(server);
  });

  after(() => server.close());

  it('answers a scanner path with an empty 404 before later middleware', async () => {
    const response = await fetch(`${base}/2023/.env`);
    assert.equal(response.status, 404);
    assert.equal(await response.text(), '');
    assert.equal(reached, 0);
  });

  it('serves the app as before', async () => {
    assert.equal(await (await fetch(`${base}/`)).text(), 'home');
    assert.equal(await (await fetch(`${base}/api/status`)).text(), 'ok');
  });
});

describe('scannerGuard options', () => {
  it('reports through onBlock, and only reports in a dry run', async () => {
    const blocked = [];
    const guard = scannerGuard({ dryRun: true, onBlock: (req, path) => blocked.push([req.method, path]) });
    const server = createServer((req, res) => guard(req, res, () => res.end('page')));
    const base = await listen(server);
    try {
      assert.equal(await (await fetch(`${base}/.git/config`, { method: 'POST' })).text(), 'page');
      assert.deepEqual(blocked, [['POST', '/.git/config']]);
    } finally {
      server.close();
    }
  });
});

describe('scannerGuard with a plain Node server', () => {
  it('stops a scanner path and calls next for the rest', async () => {
    const guard = scannerGuard();
    const server = createServer((req, res) => guard(req, res, () => res.end('page')));
    const base = await listen(server);
    try {
      assert.equal((await fetch(`${base}/wp-login.php`)).status, 404);
      assert.equal(await (await fetch(`${base}/about`)).text(), 'page');
    } finally {
      server.close();
    }
  });
});
