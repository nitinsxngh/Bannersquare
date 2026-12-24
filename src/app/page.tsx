import { cookies } from 'next/headers';
import { AdvertisingBoard } from '@/components/advertising-board';
import { listActiveProducts } from '@/lib/server/product-repository';
import { accountIdForSession } from '@/lib/server/auth';
import { listVotedProductIds } from '@/lib/server/voting-service';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [products, cookieStore] = await Promise.all([listActiveProducts(), cookies()]);
  const userId = await accountIdForSession(cookieStore.get('bs_session')?.value ?? '');
  const votedProductIds = userId ? await listVotedProductIds(userId, products.map((product) => product.id)) : [];
  return <AdvertisingBoard products={products} isAuthenticated={Boolean(userId)} votedProductIds={votedProductIds} />;
}
