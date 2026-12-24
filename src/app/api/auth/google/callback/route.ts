import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { exchangeGoogleCode } from '@/lib/server/auth';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');
  const cookieStore = await cookies();
  const verifier = cookieStore.get('bs_oauth_verifier')?.value;
  const redirectPath = cookieStore.get('bs_oauth_redirect')?.value;
  const expectedState = cookieStore.get('bs_oauth_state')?.value;
  const safeRedirectPath = redirectPath?.startsWith('/') && !redirectPath.startsWith('//') && !redirectPath.includes('\\') ? redirectPath : '/products';
  const redirect = new URL(safeRedirectPath, url.origin);
  if (!code || !verifier || !returnedState || !expectedState || returnedState !== expectedState) return NextResponse.redirect(new URL('/login?google=error', url.origin));
  try {
    const session = await exchangeGoogleCode(code, verifier, new URL('/api/auth/google/callback', url.origin).toString());
    if (!session.access_token) throw new Error('Missing access token');
    const response = NextResponse.redirect(redirect);
    response.cookies.set('bs_session', session.access_token, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: session.expires_in || 60 * 60 * 24 * 14,
    });
    response.cookies.set('bs_oauth_verifier', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google/callback', maxAge: 0 });
    response.cookies.set('bs_oauth_redirect', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google/callback', maxAge: 0 });
    response.cookies.set('bs_oauth_state', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google/callback', maxAge: 0 });
    return response;
  } catch {
    return NextResponse.redirect(new URL('/login?google=error', url.origin));
  }
}
