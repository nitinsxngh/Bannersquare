import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createGoogleAuthorizationUrl } from '@/lib/server/auth';
import { isSameOrigin } from '@/lib/server/auth-request';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.redirect(new URL('/login?google=error', request.url));
  const requestedRedirect = new URL(request.url).searchParams.get('next') ?? '/products';
  const redirectPath = requestedRedirect.startsWith('/') && !requestedRedirect.startsWith('//') && !requestedRedirect.includes('\\')
    ? requestedRedirect
    : '/products';
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const state = randomBytes(32).toString('base64url');
  const callback = new URL('/api/auth/google/callback', request.url).toString();
  try {
    const response = NextResponse.redirect(createGoogleAuthorizationUrl(callback, challenge, state));
    response.cookies.set('bs_oauth_verifier', verifier, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google/callback', maxAge: 600,
    });
    response.cookies.set('bs_oauth_redirect', redirectPath, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google/callback', maxAge: 600,
    });
    response.cookies.set('bs_oauth_state', state, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google/callback', maxAge: 600,
    });
    return response;
  } catch {
    return NextResponse.redirect(new URL('/login?google=unconfigured', request.url));
  }
}
