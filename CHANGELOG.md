# Changelog

## 1.1.1

- No change to the package's code. The type tests now run on TypeScript 7, and releases are published from GitHub Actions through npm trusted publishing, with provenance.

## 1.1.0

- **Fix:** an `async` `onBlock` that rejected became an unhandled rejection, which stops a Node process by default. `onBlock` may now return a promise: a rejection is ignored, and the response never waits for it.
- **Fix:** a `RegExp` with the `g` or `y` flag in `allow` or `block` gave alternating results across requests. It now matches the same way every time, and its `lastIndex` is left alone.
- Admin and debug names match whole path segments, so `/wordpress-guide`, `/phpinformation` and `/actuators` are no longer blocked. Bare `/_profiler` and `/_ignition` are.
- TypeScript types for the Fastify request fields in `onBlock` (`ip`, `id`, `method`, `url`, `headers`, `raw`), and for Express's request with `scannerGuard<express.Request>()`.
- `DEFAULT_RULES` and `STRICT_RULES` are no longer exported. They were never documented; the package exports `isScannerPath`, `fastifyScannerGuard` and `scannerGuard`.
- README: in Fastify, a malformed URL gets Fastify's own 400 before any plugin runs; `allow` and `/.well-known/` precedence spelled out.

## 1.0.0

- First release: `isScannerPath`, the Fastify plugin `fastifyScannerGuard`, and `scannerGuard` middleware for Express, Connect and plain Node.
- Options: `strict`, `allow` and `block` choose what's blocked; `onBlock` reports each blocked request; `dryRun` reports without blocking.
- `isScannerPath` takes a full URL too, for the Fetch API: Hono, Bun, Deno, Cloudflare Workers, Next.js middleware.
