import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Http2ServerRequest } from 'node:http2';

export interface ScannerPathOptions {
  /** Also block data and config file types (.json, .xml, .yml, .map, .lock …) and /credentials, /vendor. For apps that serve none. */
  strict?: boolean;
  /** Exceptions to the rules: an exact path, a path ending in / for everything under it, or a RegExp. Malformed encoding and traversal still block. */
  allow?: Array<string | RegExp>;
  /** Additional rules, in the same forms as allow. allow and /.well-known/ take precedence. */
  block?: Array<string | RegExp>;
}

export interface ScannerGuardOptions<Request = unknown> extends ScannerPathOptions {
  /** Report only: call onBlock but let every request through, to see what would be blocked before turning it on. */
  dryRun?: boolean;
  /** Called with the decoded path (or original URL if decoding fails). Throws and rejected promises are ignored; reporting never delays the response. */
  onBlock?: (request: Request, path: string) => void;
}

/** True when a scanner rule matches this URL, absolute or a path. /.well-known/ is exempt unless encoding is malformed or traversal is present. */
export function isScannerPath(url: string, options?: ScannerPathOptions): boolean;

/** Request fields available to onBlock in the Fastify adapter, without requiring Fastify's types. */
export interface ScannerGuardFastifyRequest {
  id: string;
  ip: string;
  method: string;
  url: string;
  headers: IncomingMessage['headers'] | Http2ServerRequest['headers'];
  raw: IncomingMessage | Http2ServerRequest;
}

interface ScannerGuardFastifyInstance {
  addHook(
    name: 'onRequest',
    hook: (
      request: ScannerGuardFastifyRequest,
      reply: { code(status: number): { send(): unknown } }
    ) => Promise<unknown>
  ): unknown;
}

/** Fastify plugin (4 or 5): an empty 404 for scanner paths, before any hook added after it. Register it first. */
export function fastifyScannerGuard(
  fastify: ScannerGuardFastifyInstance,
  options: ScannerGuardOptions<ScannerGuardFastifyRequest>
): Promise<void>;

/** Middleware for Express, Connect or a plain Node server: an empty 404 for scanner paths. Add it first. */
export function scannerGuard<Request extends IncomingMessage = IncomingMessage>(
  options?: ScannerGuardOptions<Request>
): (req: Request, res: ServerResponse, next: () => void) => void;

export const DEFAULT_RULES: RegExp[];
export const STRICT_RULES: RegExp[];
