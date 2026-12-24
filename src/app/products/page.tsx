import { cookies } from 'next/headers';
import { listActiveProducts } from '@/lib/server/product-repository';
import { ProductCatalog } from '@/components/product-catalog';
import { accountIdForSession } from '@/lib/server/auth';
import { listVotedProductIds } from '@/lib/server/voting-service';

export const metadata = {
  title: 'Products — BannerSquare',
  description: 'Discover products, vote for your favorites, and help rank the BannerSquare board.',
};

export const dynamic = 'force-dynamic';

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ add?: string; q?: string; bids?: string }> }) {
  const [products, cookieStore, params] = await Promise.all([listActiveProducts(), cookies(), searchParams]);
  const userId = await accountIdForSession(cookieStore.get('bs_session')?.value ?? '');
  const votedProductIds = userId ? await listVotedProductIds(userId, products.map((product) => product.id)) : [];

  return (
    <main className="products-page">
      <ProductCatalog products={products} isAuthenticated={Boolean(userId)} votedProductIds={votedProductIds} openAddInitially={params.add === '1'} searchQuery={params.q ?? ''} initialRanking={params.bids === '1' ? 'bids' : 'votes'} />
    </main>
  );
}
