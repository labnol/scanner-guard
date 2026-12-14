import { shouldStop } from './guard.js';

/**
 * Fastify plugin: answers scanner paths with an empty 404 before any hook added after it, such as a rate limiter's,
 * sessions or logging hooks. Fastify's built-in request logging still runs. Register it first. Works with Fastify 4 and 5.
 *
 * @param {import('fastify').FastifyInstance} fastify
 * @param {{ strict?: boolean, allow?: Array<string | RegExp>, block?: Array<string | RegExp>, dryRun?: boolean, onBlock?: Function }} options
 */
export const fastifyScannerGuard = async (fastify, options) => {
  fastify.addHook('onRequest', async (request, reply) => {
    if (shouldStop(request.url, request, options)) return reply.code(404).send();
  });
};

// Fastify would otherwise scope the hook to this plugin; this applies it to every route, as fastify-plugin does
fastifyScannerGuard[Symbol.for('skip-override')] = true;
