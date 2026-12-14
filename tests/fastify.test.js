import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import Fastify from 'fastify';

import { fastifyScannerGuard } from '../src/index.js';

// An app with the guard first, then a hook that counts the requests reaching it, and routes at two levels
const buildApp = async (options = {}) => {
  const fastify = Fastify();
  await fastify.register(fastifyScannerGuard, options);
  let reached = 0;
  fastify.addHook('onRequest', async () => {
    reached += 1;
  });
  fastify.get('/', async () => 'home');
  await fastify.register(
    async (scope) => {
      scope.get('/status', async () => 'ok');
    },
    { prefix: '/api' }
  );
  return { fastify, reached: () => reached };
};

describe('fastifyScannerGuard', () => {
  it('answers a scanner path with an empty 404 before later hooks run', async () => {
    const { fastify, reached } = await buildApp();
    const response = await fastify.inject({ method: 'GET', url: '/.env' });
    assert.equal(response.statusCode, 404);
    assert.equal(response.body, '');
    assert.equal(reached(), 0);
  });

  it('guards routes in nested plugins too', async () => {
    const { fastify, reached } = await buildApp();
    assert.equal((await fastify.inject({ method: 'GET', url: '/api/.git/config' })).statusCode, 404);
    assert.equal((await fastify.inject({ method: 'GET', url: '/api/status' })).body, 'ok');
    assert.equal(reached(), 1);
  });

  it('blocks every method, not just GET', async () => {
    const { fastify } = await buildApp();
    for (const method of ['POST', 'HEAD', 'OPTIONS', 'PUT']) {
      assert.equal((await fastify.inject({ method, url: '/wp-login.php' })).statusCode, 404);
    }
  });

  it('calls onBlock with the decoded path, and ignores its errors', async () => {
    const blocked = [];
    const { fastify } = await buildApp({
      onBlock: (request, path) => {
        blocked.push([request.method, path]);
        throw new Error('metrics down');
      },
    });
    assert.equal((await fastify.inject({ method: 'GET', url: '/%2eenv?x=1' })).statusCode, 404);
    assert.deepEqual(blocked, [['GET', '/.env']]);
  });

  it('only reports in a dry run', async () => {
    const blocked = [];
    const { fastify, reached } = await buildApp({ dryRun: true, onBlock: (_request, path) => blocked.push(path) });
    assert.equal((await fastify.inject({ method: 'GET', url: '/.env' })).statusCode, 404); // the app's own 404
    assert.deepEqual(blocked, ['/.env']);
    assert.equal(reached(), 1);
  });

  it('passes options through', async () => {
    const { fastify } = await buildApp({ strict: true, allow: ['/sitemap.xml'] });
    assert.equal((await fastify.inject({ method: 'GET', url: '/manifest.json' })).statusCode, 404);
    assert.equal((await fastify.inject({ method: 'GET', url: '/' })).statusCode, 200);
  });
});
