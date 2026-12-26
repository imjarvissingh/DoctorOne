import { NextResponse, type NextRequest } from 'next/server';

/**
 * The site sends `Referrer-Policy: no-referrer`, so a browser posts an ordinary form with
 * `Origin: null`, which Next's cross-site check refuses. `Sec-Fetch-Site` is set by the browser and
 * pages cannot forge it, so a form it marks as same-origin gets this site's origin back. Every
 * other request is left as it came.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  if (
    request.method !== 'POST' ||
    headers.get('origin') !== 'null' ||
    headers.get('sec-fetch-site') !== 'same-origin' ||
    !host
  ) {
    return NextResponse.next();
  }
  headers.set('origin', `https://${host}`);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ['/((?!_next/).*)'] };
