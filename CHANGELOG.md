# Changelog

## 1.0.0

- First release: `isScannerPath`, the Fastify plugin `fastifyScannerGuard`, and `scannerGuard` middleware for Express, Connect and plain Node.
- Options: `strict`, `allow` and `block` choose what's blocked; `onBlock` reports each blocked request; `dryRun` reports without blocking.
- `isScannerPath` takes a full URL too, for the Fetch API: Hono, Bun, Deno, Cloudflare Workers, Next.js middleware.
- `onBlock` may return a promise: a rejection is ignored, and the response never waits for it.
- A `RegExp` in `allow` or `block` matches the same way on every request, `g` and `y` flags included, and its `lastIndex` is left alone.
- TypeScript types for the Fastify request fields in `onBlock` (`ip`, `id`, `method`, `url`, `headers`, `raw`), and for Express's request with `scannerGuard<express.Request>()`.
