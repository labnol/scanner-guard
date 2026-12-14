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
