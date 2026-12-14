import { isScannerPath, toPath } from './match.js';

/**
 * Whether the adapters should answer this request with a 404: a scanner path, outside a dry run. Calls onBlock for
 * every scanner path, in a dry run too, so a team can see what strict mode would block before turning it on.
 */
export const shouldStop = (url, request, options = {}) => {
  if (!isScannerPath(url, options)) return false;
  try {
    options.onBlock?.(request, toPath(url) ?? url); // The URL as sent when it can't be decoded
  } catch {
    // A failing metric or log line must not turn a 404 into a server error
  }
  return !options.dryRun;
};
