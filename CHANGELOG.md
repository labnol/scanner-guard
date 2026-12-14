# Changelog

## 1.0.0

- First release: `isScannerPath`, the Fastify plugin `fastifyScannerGuard`, and `scannerGuard` middleware for Express, Connect and plain Node.
- Options: `strict`, `allow` and `block` choose what's blocked; `onBlock` reports each blocked request; `dryRun` reports without blocking.
- `isScannerPath` takes a full URL too, for the Fetch API: Hono, Bun, Deno, Cloudflare Workers, Next.js middleware.
