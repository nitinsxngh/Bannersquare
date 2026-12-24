import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { PosterBoard } from '@/components/poster-board';
import { listActiveProducts } from '@/lib/server/product-repository';
import { accountIdForSession } from '@/lib/server/auth';

export const metadata: Metadata = {
  title: 'Bid poster — BannerSquare',
  description: 'The original BannerSquare bid board poster.',
};

export const dynamic = 'force-dynamic';

export default async function PosterPage({ searchParams }: { searchParams: Promise<{ spot?: string; returnTo?: string }> }) {
  const [products, cookieStore, params] = await Promise.all([listActiveProducts(), cookies(), searchParams]);
  const isAuthenticated = Boolean(await accountIdForSession(cookieStore.get('bs_session')?.value ?? ''));
  // Only allow returning to the Products page, never an arbitrary URL.
  const returnTo = params.returnTo?.startsWith('/products') ? params.returnTo : undefined;
  return <PosterBoard products={products} isAuthenticated={isAuthenticated} initialProductId={params.spot} returnTo={returnTo} />;
}
