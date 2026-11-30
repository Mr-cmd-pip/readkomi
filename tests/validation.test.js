import { describe, it, expect } from 'vitest';
import { isUuid, normalizeAtHomeBaseUrl } from '../src/lib/validation.js';

describe('Proxy input validation', () => {
  it('accepts MangaDex UUIDs and rejects path tricks', () => {
    expect(isUuid('32d76d19-8a05-4db0-9fc2-e0b0648fe9d0')).toBe(true);
    expect(isUuid('x/../32d76d19-8a05-4db0-9fc2-e0b0648fe9d0')).toBe(false);
    expect(isUuid('../user/me')).toBe(false);
    expect(isUuid('')).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });

  it('only allows MangaDex@Home image servers as page base URLs', () => {
    expect(normalizeAtHomeBaseUrl('https://abc123.def456.mangadex.network')).toBe('https://abc123.def456.mangadex.network');
    expect(normalizeAtHomeBaseUrl('https://abc.mangadex.network:44300/')).toBe('https://abc.mangadex.network:44300');
    expect(normalizeAtHomeBaseUrl('https://uploads.mangadex.org')).toBe('https://uploads.mangadex.org');

    expect(normalizeAtHomeBaseUrl('http://abc.mangadex.network')).toBeNull(); // not https
    expect(normalizeAtHomeBaseUrl('https://169.254.169.254')).toBeNull(); // cloud metadata
    expect(normalizeAtHomeBaseUrl('https://localhost:3000')).toBeNull();
    expect(normalizeAtHomeBaseUrl('https://evil.com/.mangadex.network')).toBeNull();
    expect(normalizeAtHomeBaseUrl('https://mangadex.network.evil.com')).toBeNull();
    expect(normalizeAtHomeBaseUrl('https://user:pw@abc.mangadex.network')).toBeNull();
    expect(normalizeAtHomeBaseUrl('not a url')).toBeNull();
  });
});
