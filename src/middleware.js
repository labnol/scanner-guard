import { shouldStop } from './guard.js';

/**
 * Middleware for Express, Connect or a plain Node server: answers scanner paths with an empty 404 and stops there.
 * Add it before other middleware.
 *
 * @param {{ strict?: boolean, allow?: Array<string | RegExp>, block?: Array<string | RegExp>, dryRun?: boolean, onBlock?: Function }} [options]
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => void}
 */
export const scannerGuard =
  (options = {}) =>
  (req, res, next) => {
    // Express rewrites req.url inside a mounted router; originalUrl is the path as requested
    const url = req.originalUrl ?? req.url;
    if (!shouldStop(url, req, options)) return next();
    res.statusCode = 404;
    res.end();
  };
