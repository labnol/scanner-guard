import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ScannerPathOptions {
  /** Also block data and config file types (.json, .xml, .yml, .map, .lock …) and /credentials, /vendor. For apps that serve none. */
  strict?: boolean;
  /** Paths never blocked: an exact path, a path ending in / for everything under it, or a RegExp. */
  allow?: Array<string | RegExp>;
  /** Paths always blocked, in the same forms as allow, such as your own scanner noise: ['/graphql', '/debug/']. */
  block?: Array<string | RegExp>;
}

export interface ScannerGuardOptions<Request = unknown> extends ScannerPathOptions {
  /** Report only: call onBlock but let every request through, to see what would be blocked before turning it on. */
  dryRun?: boolean;
  /** Called for each scanner request, with its decoded path: count it, sample a log line, note the IP. Errors are ignored. */
  onBlock?: (request: Request, path: string) => void;
}

/** true when only a vulnerability scanner would ask for this URL, absolute or a path. /.well-known/ is never blocked. */
export function isScannerPath(url: string, options?: ScannerPathOptions): boolean;

/** Fastify plugin (4 or 5): an empty 404 for scanner paths, before any hook added after it. Register it first. */
export function fastifyScannerGuard(fastify: any, options: ScannerGuardOptions): Promise<void>;

/** Middleware for Express, Connect or a plain Node server: an empty 404 for scanner paths. Add it first. */
export function scannerGuard(
  options?: ScannerGuardOptions<IncomingMessage>
): (req: IncomingMessage, res: ServerResponse, next: () => void) => void;

export const DEFAULT_RULES: RegExp[];
export const STRICT_RULES: RegExp[];
