/**
 * Input checks for the MangaDex proxy routes.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** MangaDex ids are UUIDs; anything else could rewrite the upstream path (e.g. "x/../y"). */
export function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

/**
 * At-Home image servers are MangaDex@Home nodes (*.mangadex.network) or the
 * uploads.mangadex.org fallback. Returns the normalized base URL, or null when the
 * value would make the page proxy fetch some other host (SSRF).
 */
export function normalizeAtHomeBaseUrl(value) {
  if (typeof value !== 'string' || value.length > 512) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const allowed = host.endsWith('.mangadex.network') || host === 'uploads.mangadex.org';
  if (!allowed) return null;
  const path = url.pathname.replace(/\/+$/, '');
  if (path.includes('..')) return null;
  return `${url.origin}${path}`;
}
