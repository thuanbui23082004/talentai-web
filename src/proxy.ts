import { NextRequest, NextResponse } from 'next/server';
import { handleAuthRequest } from '@/server/bff/auth/handler';
import { readServerSession } from '@/server/bff/auth/session';
import { getServerEnv } from '@/lib/env';
import { AuthServiceError, authRetryAfter } from '@/server/bff/auth/service-error';

// Renew cookies before Server Components run. Role guards still verify the user.
export async function proxy(request: NextRequest) {
  // Admin mock uses its own session; stale real auth cookies must not block /admin/login.
  if (request.nextUrl.pathname.startsWith('/admin/') && getServerEnv().DATA_MODE === 'mock')
    return NextResponse.next();
  if (!request.cookies.has('refresh_token') && !request.cookies.has('access_token')) return NextResponse.next();
  try {
    if (await readServerSession(request.headers.get('cookie'))) return NextResponse.next();
    const refreshUrl = new URL('/api/bff/auth/refresh', request.url);
    const renewed = await handleAuthRequest(new Request(refreshUrl, {
      method: 'POST',
      headers: { cookie: request.headers.get('cookie') ?? '', origin: refreshUrl.origin },
    }));
    if (!renewed) return unavailable(request);
    const cookies = new NextResponse(null, { headers: renewed.headers }).cookies.getAll();
    if (renewed.ok) {
      for (const cookie of cookies) request.cookies.set(cookie.name, cookie.value);
      const response = NextResponse.next({ request: { headers: request.headers } });
      for (const cookie of renewed.headers.getSetCookie()) response.headers.append('Set-Cookie', cookie);
      return response;
    }
    if (renewed.status === 401) {
      const response = NextResponse.redirect(new URL('/login?reason=expired', request.url));
      for (const cookie of renewed.headers.getSetCookie()) response.headers.append('Set-Cookie', cookie);
      return response;
    }
    return unavailable(request, renewed.status === 429 ? 429 : 503, authRetryAfter(renewed.headers.get('Retry-After'), renewed.status === 429 ? 60 : 5));
  } catch (error) {
    return error instanceof AuthServiceError ? unavailable(request, error.status, error.retryAfter) : unavailable(request);
  }
}

function unavailable(request: NextRequest, status: 429 | 503 = 503, retryAfter = 5) {
  const target = new URL('/session-unavailable', request.url);
  target.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
  target.searchParams.set('reason', status === 429 ? 'rate-limited' : 'unavailable');
  target.searchParams.set('retryAfter', String(retryAfter));
  return NextResponse.rewrite(target, {
    status, headers: { 'Cache-Control': 'private, no-store', 'Retry-After': String(retryAfter) },
  });
}

export const config = { matcher: ['/candidate/:path*', '/recruiter/:path*', '/admin/:path*'] };
