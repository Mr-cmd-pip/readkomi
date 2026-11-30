import { NextResponse } from 'next/server';

/**
 * Per-request Content-Security-Policy with a script nonce.
 * Next.js reads the nonce from the request's CSP header and applies it to its own scripts;
 * the root layout reads `x-nonce` for the inline theme script.
 */
export function middleware(request) {
  const nonce = btoa(crypto.randomUUID());
  const isDev = process.env.NODE_ENV !== 'production';

  const csp = [
    "default-src 'self'",
    // 'strict-dynamic' lets nonce'd Next.js chunks load their own children.
    // React dev tooling needs eval, so 'unsafe-eval' is development-only.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    // Inline style attributes (progress bars, skeleton widths) need 'unsafe-inline' for styles only.
    "style-src 'self' 'unsafe-inline'",
    // Covers and pages are proxied through /api, so every image is same-origin.
    "img-src 'self' data: blob:",
    "font-src 'self'",
    // Dev hot reload uses a websocket.
    `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: API routes return JSON/images and static assets carry no scripts.
      source: '/((?!api|_next/static|_next/image|icon.svg|favicon.ico).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
