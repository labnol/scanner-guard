# Scanner Guard: Block .env, .git and WordPress Scanners in Express, Fastify and Node.js

Vulnerability scanners ask every site on the internet for `/.env`, `/.git/config`, `/wp-login.php`, `/phpinfo` and hundreds of paths like them. Your app answers each one with a 404 anyway, but only after the rate limiter, sessions and logging have run, so a single scanner can mean hundreds of Redis calls and log lines an hour.

Scanner Guard answers common scanner paths with an empty 404 before later middleware and hooks run. It works with Fastify, Express, Connect, a plain Node server and any runtime with the Fetch API, and it has no runtime dependencies.

```bash
npm install @labnol/scanner-guard
```

It needs Node 18 or later. It's an ES module: `import` works on every version, and `require()` on Node 20.19+ and 22.12+. TypeScript types are included.

## Usage

Add it first, so the hooks and middleware after it never see scanner requests.

Logging performed before the guard still runs. In particular, Fastify's built-in request logging still records blocked requests; registering this plugin first does not suppress those logs.

**Fastify** (4 or 5):

```js
import Fastify from 'fastify';
import { fastifyScannerGuard } from '@labnol/scanner-guard';

const fastify = Fastify();
await fastify.register(fastifyScannerGuard);
// then your rate limiter, sessions, routes …
```

**Express**, or Connect:

```js
import express from 'express';
import { scannerGuard } from '@labnol/scanner-guard';

const app = express();
app.use(scannerGuard());
// then your other middleware and routes …
```

**A plain Node server:**

```js
import { createServer } from 'node:http';
import { scannerGuard } from '@labnol/scanner-guard';

const guard = scannerGuard();
createServer((req, res) => guard(req, res, () => handle(req, res))).listen(3000);
```

**The Fetch API:** Hono, Bun, Deno, Cloudflare Workers, Next.js middleware. `isScannerPath` takes a full URL:

```js
import { isScannerPath } from '@labnol/scanner-guard';

export default {
  fetch(request) {
    if (isScannerPath(request.url)) return new Response(null, { status: 404 });
    return handle(request);
  },
};
```

**Anywhere else**, such as in your own logging, to leave scanner traffic out:

```js
isScannerPath('/2023/.env'); // true
isScannerPath('/api/users/42'); // false
```

## What it blocks

The default rules target common scanner probes. They are heuristics: a real application can serve one of these paths. Use `dryRun` to check your traffic and `allow` for legitimate exceptions.

- **Dot files and folders** anywhere in the path: `/.env`, `/2023/.env`, `/.git/config`, `/.github/workflows/main.yml`, `/.aws/credentials`
- **Server scripts:** `.php`, `.asp`, `.aspx`, `.jsp`, `.cgi`, also with a path after them (`/index.php/admin`)
- **Secret and backup files:** `.env`, `.ini`, `.bak`, `.old`, `.backup`, `.sql`, `.pem`, `.key`, `.cnf`, `.tfvars`, `.tfstate`
- **Other software's admin and debug pages:** `/wp-…`, `/wordpress`, `/cgi-bin`, `/phpinfo`, `/phpmyadmin`, `/actuator`, `/_profiler/`, `/_ignition/`
- **Key and build files by name:** `id_rsa` and its kin, `kubeconfig`, `Dockerfile`, `Jenkinsfile`, `node_modules`

`/.well-known/` is exempt from the rules, including custom `block` entries: it's where other services look for `security.txt`, app links and OAuth metadata. Malformed encoding and traversal checks still apply.

Every HTTP method is blocked, so a `POST /wp-login.php` gets the same 404 as a `GET`. Built-in rules ignore case (`/WP-LOGIN.PHP`, `/.ENV`); custom strings are case-sensitive and regular expressions use their own flags. Matching ignores the query string and fragment. The path is decoded once, so `/%2eenv` counts as `/.env`. A path with malformed encoding or a `..` segment is blocked, even under `/.well-known/` or an `allow` entry. Extra slashes don't hide a dot file (`///.env`).

In Fastify, a path with malformed encoding never reaches the guard: Fastify's router answers it with its own 400 (`FST_ERR_BAD_URL`) before any plugin runs, so `onBlock` isn't called for it.

## Options

Pass them to `scannerGuard()`, as the second argument of Fastify's `register`, or to `isScannerPath`:

```js
await fastify.register(fastifyScannerGuard, { strict: true, allow: ['/sitemap.xml'] });

scannerGuard({
  strict: true,
  allow: ['/sitemap.xml', '/.config/', /^\/exports\/.+\.json$/],
  block: ['/graphql', '/debug/'],
  onBlock: (req, path) => console.log('Blocked', req.method, path),
});
```

- **`strict`** also blocks data, config, source map, lockfile and archive types (`.json`, `.xml`, `.yml`, `.log`, `.conf`, `.toml`, `.py`, `.map`, `.lock`, `.zip`, `.tar`, `.gz` …) and paths named `credentials` or `vendor`. Many apps serve `sitemap.xml` or `manifest.json`, so this is off by default. Turn it on if your app serves none of them, or allow the ones it does.
- **`allow`** lists exceptions: an exact path (`'/sitemap.xml'`), a path ending in `/` for everything under it (`'/.config/'`), or a `RegExp`. It wins over built-in and custom rules. Malformed encoding and traversal checks take precedence over `allow`.
- **`block`** adds your own paths, in the same three forms: the noise in your logs that the rules leave alone because a real app could use it, such as `/graphql` or `/debug/`.
- **`onBlock(request, path)`** is called for each matched request, with its decoded path, or the original URL if decoding fails: count it, sample a log line, or note the IP for your firewall. `request` is Fastify's request in the Fastify plugin (`request.ip`), and Node's `IncomingMessage` in the middleware (`req.socket.remoteAddress`, or `req.ip` in Express). It may return a promise. Synchronous throws and promise rejections are ignored, and the response never waits for reporting to finish.
- **`dryRun: true`** blocks nothing: it calls `onBlock` and lets every request through. Run it for a day with `strict: true` to see what strict mode would block before you turn it on.

`isScannerPath(url, options)` takes `strict`, `allow` and `block`.

Regular expressions are tested from the beginning on every request, including expressions with `g` or `y`. Their `lastIndex` is left unchanged.

TypeScript infers the common Fastify request fields in `onBlock`, including `ip`, `id`, `method`, `url`, `headers` and `raw`, without requiring Fastify as a type dependency. For Express-specific fields, use `scannerGuard<express.Request>({ onBlock: (req) => { console.log(req.ip); } })` after importing Express's types.

Against 454 different paths that two scanners sent one production site over two days, the default rules block 304 and strict mode blocks 421. The rest are ordinary words a real app could use, such as `/info`, `/debug` and `/graphql`, so they're left to your normal 404.

## Speed

About 0.2 µs per request on Node 24 (Apple silicon), in either mode, and under half a millisecond for a crafted 150,000-character path.

Run `npm run bench` from a checkout to measure the matcher on your machine. It reports the Node version and CPU, warms up with 100,000 calls, then measures seven rounds of one million calls in each mode. Requests are a 50/50 mix of the scanner fixture and legitimate application paths. Results include minimum, median and maximum microseconds per request, fixture match counts, and a separate 150,002-character crafted-path measurement.

These timings measure `isScannerPath` with the built-in rules. They exclude HTTP handling, custom patterns and `onBlock` callbacks; custom regular expressions can have different performance characteristics.

## What it isn't

A filter on paths, run inside your app. The requests still reach your server; to stop them earlier, put a firewall or CDN in front of it. It doesn't look inside requests either, so it's no defence against SQL injection or cross-site scripting on your real routes.

## License

MIT
