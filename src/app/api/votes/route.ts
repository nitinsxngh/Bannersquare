import { cookies } from 'next/headers';
import { isSameOrigin } from '@/lib/server/auth-request';
import { castProductVote, VoteError } from '@/lib/server/voting-service';
import { accountIdForSession } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) return Response.json({ error: 'Invalid request origin.' }, { status: 403 });
    const cookieStore = await cookies();
    const token = cookieStore.get('bs_session')?.value;
    if (!token) return Response.json({ error: 'Sign in to vote.' }, { status: 401, headers: { 'cache-control': 'no-store' } });
    const userId = await accountIdForSession(token);
    if (!userId) return Response.json({ error: 'Your session has expired. Sign in again to vote.' }, { status: 401, headers: { 'cache-control': 'no-store' } });

    const body = await request.json().catch(() => null) as { productId?: unknown } | null;
    const productId = typeof body?.productId === 'string' ? body.productId : '';
    if (!/^[a-z0-9-]{1,80}$/.test(productId)) return Response.json({ error: 'Choose a valid product.' }, { status: 400 });
    const result = await castProductVote(productId, userId);
    return Response.json(result, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    if (error instanceof VoteError) return Response.json({ error: error.message }, { status: error.status, headers: { 'cache-control': 'no-store' } });
    console.error('Product vote failed', error);
    return Response.json({ error: 'We could not save your vote. Please try again.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
