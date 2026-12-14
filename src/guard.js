import { isScannerPath } from './match.js';
import { toPath } from './path.js';

/**
 * Whether the adapters should answer this request with a 404: a scanner path, outside a dry run. Calls onBlock for
 * every scanner path, in a dry run too, so a team can see what strict mode would block before turning it on.
 */
export const shouldBlock = (url, request, options) => {
  if (!isScannerPath(url, options)) return false;
  try {
    const result = options.onBlock?.(request, toPath(url) ?? url); // The URL as sent when it can't be decoded
    // Observe async failures without making the response wait for reporting.
    if (result && typeof result.then === 'function') Promise.resolve(result).catch(() => {});
  } catch {
    // A failing metric or log line must not turn a 404 into a server error
  }
  return !options.dryRun;
};
