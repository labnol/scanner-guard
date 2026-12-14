import { createServer } from 'node:http';

import express from 'express';
import Fastify from 'fastify';

import { fastifyScannerGuard, isScannerPath, scannerGuard, type ScannerGuardOptions } from '@labnol/scanner-guard';

const fastify = Fastify();
fastify.register(fastifyScannerGuard);
Fastify({ http2: true }).register(fastifyScannerGuard);
fastify.register(fastifyScannerGuard, {
  strict: true,
  onBlock: async (request, path) => {
    const ip: string = request.ip;
    const method: string = request.method;
    const id: string = request.id;
    const url: string = request.url;
    const agent: string | undefined = request.headers['user-agent'];
    request.raw.socket.remoteAddress;
    void [ip, method, id, url, agent, path];
    // @ts-expect-error Fastify request properties are checked.
    request.missing;
  },
});

const app = express();
app.use(scannerGuard());
app.use(
  scannerGuard<express.Request>({
    onBlock: (request) => {
      const ip: string | undefined = request.ip;
      request.get('user-agent');
      void ip;
    },
  })
);

const guard = scannerGuard({
  onBlock: async (request) => {
    request.socket.remoteAddress;
    // @ts-expect-error Plain Node requests have no Express ip property.
    request.ip;
  },
});
createServer((request, response) => guard(request, response, () => response.end()));
const options: ScannerGuardOptions = { strict: true, allow: ['/sitemap.xml', /^\/exports\//g] };
const matched: boolean = isScannerPath('https://example.com/.env', options);
void matched;
// @ts-expect-error strict must be a boolean.
isScannerPath('/.env', { strict: 'yes' });
