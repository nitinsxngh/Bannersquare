import { NextResponse } from 'next/server';
import { loginAccount } from '@/lib/server/auth';
import { isSameOrigin, readAuthCredentials } from '@/lib/server/auth-request';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
    const credentials = await readAuthCredentials(request);
    const email = credentials?.email || '';
    const password = credentials?.password || '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 1 || password.length > 128) {
      return NextResponse.json({ error: 'Enter a valid email and password.' }, { status: 400 });
    }
    const result = await loginAccount(email, password);
    if (!result.access_token) return NextResponse.json({ error: 'Unable to sign in. Confirm your email and try again.' }, { status: 401 });
    const response = NextResponse.json({ ok: true, message: 'You are signed in.' });
    response.cookies.set('bs_session', result.access_token, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/',
      maxAge: result.expires_in || 60 * 60 * 24 * 14,
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'Email or password is incorrect.') return NextResponse.json({ error: message }, { status: 401 });
    console.error('Account sign-in failed', error);
    return NextResponse.json({ error: 'Sign-in is temporarily unavailable. Please try again.' }, { status: 503 });
  }
}
