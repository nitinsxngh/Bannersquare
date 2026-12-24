import { NextResponse } from 'next/server';
import { registerAccount } from '@/lib/server/auth';
import { isSameOrigin, readAuthCredentials } from '@/lib/server/auth-request';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
    const credentials = await readAuthCredentials(request);
    const email = credentials?.email || '';
    const password = credentials?.password || '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    if (password.length < 8 || password.length > 128) return NextResponse.json({ error: 'Password must be between 8 and 128 characters.' }, { status: 400 });

    const result = await registerAccount(email, password);
    if (result.access_token) {
      const response = NextResponse.json({ ok: true, authenticated: true, message: 'Your account is ready.' });
      response.cookies.set('bs_session', result.access_token, {
        httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/',
        maxAge: result.expires_in || 60 * 60 * 24 * 14,
      });
      return response;
    }
    return NextResponse.json({ ok: true, authenticated: false, message: 'Your account is ready. Sign in to continue.' });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.startsWith('An account with this email')) return NextResponse.json({ error: message }, { status: 409 });
    console.error('Account registration failed', error);
    return NextResponse.json({ error: 'Account creation is temporarily unavailable. Please try again.' }, { status: 503 });
  }
}
