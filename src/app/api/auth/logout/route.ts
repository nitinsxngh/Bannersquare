import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isSameOrigin } from '@/lib/server/auth-request';
import { revokeSession } from '@/lib/server/auth';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  const token = (await cookies()).get('bs_session')?.value;
  if (token) await revokeSession(token);
  const response = NextResponse.json({ ok: true });
  response.cookies.set('bs_session', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
  return response;
}
