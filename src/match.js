import { DEFAULT_RULES, STRICT_RULES } from './rules.js';

// Service metadata paths are exempt from rules; malformed encoding and traversal still block.
const WELL_KNOWN = '/.well-known/';

// Browsers and other real clients resolve .. before sending, so a path with a .. segment is a probe. It's checked
// before the allow and /.well-known/ checks, which /.well-known/../.env would otherwise pass. A backslash or ; counts
// as a boundary too (..\ and ..; trick servers that read them as separators); no real client sends either.
const DOT_DOT_SEGMENT = /(^|[/\\])\.\.([/\\;]|$)/;

// A Fetch API request.url is absolute: https://example.com/.env
const ORIGIN = /^[a-z][a-z\d+.-]*:\/\/[^/?#]*/i;

/**
 * The path alone, without origin, query or fragment, decoded once so /%2eenv reads as /.env. null when it can't be
 * decoded: real clients never send malformed encoding, and matching it undecoded would miss an encoded ..
 */
export const toPath = (url) => {
  const path = url.replace(ORIGIN, '').split(/[?#]/)[0] || '/';
  try {
    return decodeURIComponent(path);
  } catch {
    return null;
  }
};

// An entry is a RegExp, a path ending in / for everything under it, or an exact path
const matchesAny = (path, entries) =>
  entries.some((entry) => {
    if (entry instanceof RegExp) {
      // Global and sticky expressions must start fresh without changing the caller's expression.
      if (entry.global || entry.sticky) return new RegExp(entry.source, entry.flags).test(path);
      return entry.test(path);
    }
    return entry.endsWith('/') ? path.startsWith(entry) : path === entry;
  });

/**
 * @param {string} url  A request URL, absolute or a path, such as request.url
 * @param {{ strict?: boolean, allow?: Array<string | RegExp>, block?: Array<string | RegExp> }} [options]
 * @returns {boolean} true when the path matches a scanner rule
 */
export const isScannerPath = (url, { strict = false, allow = [], block = [] } = {}) => {
  const path = toPath(url);
  if (path === null || DOT_DOT_SEGMENT.test(path)) return true;
  if (path.startsWith(WELL_KNOWN) || matchesAny(path, allow)) return false;
  if (matchesAny(path, block)) return true;
  const rules = strict ? STRICT_RULES : DEFAULT_RULES;
  return rules.some((rule) => rule.test(path));
};
