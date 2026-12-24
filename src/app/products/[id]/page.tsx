import Link from 'next/link';
import Image from 'next/image';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { advertisements } from '@/lib/ads';
import { getActiveProduct, getActiveProductHead, listActiveProducts } from '@/lib/server/product-repository';
import { ProductVoteButton } from '@/components/product-vote-button';
import { accountIdForSession } from '@/lib/server/auth';
import { listVotedProductIds } from '@/lib/server/voting-service';

type ProductPageProps = { params: Promise<{ id: string }>; searchParams: Promise<{ vote?: string }> };

export function generateStaticParams() {
  return advertisements.map(({ id }) => ({ id }));
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: ProductPageProps) {
  const { id } = await params;
  const product = await getActiveProductHead(id);
  return product
    ? { title: `${product.companyName} — BannerSquare`, description: product.tagline }
    : { title: 'Product not found — BannerSquare' };
}

export default async function ProductDetailPage({ params, searchParams }: ProductPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [product, cookieStore, activeProducts] = await Promise.all([getActiveProduct(id), cookies(), listActiveProducts()]);
  if (!product) notFound();
  const userId = await accountIdForSession(cookieStore.get('bs_session')?.value ?? '');
  const votedProductIds = userId ? await listVotedProductIds(userId, [product.id]) : [];

  const rank = activeProducts.findIndex((ad) => ad.id === product.id) + 1;

  return (
    <main className="product-detail-page">
      <div className={`detail-hero product-card--${product.theme}`}>
        {product.imageUrl && <Image className="detail-hero-image" src={`${product.imageUrl}?auto=format&fit=crop&w=1800&h=900`} alt="" aria-hidden="true" fill sizes="100vw" unoptimized />}
        <Link className="detail-back-link" href="/">← Back to board</Link>
        <span className="detail-initial" aria-hidden="true">{product.initials}</span>
        <div className="detail-hero-copy">
          <p className="eyebrow">PRODUCT HUNT · #{product.launchRank} TODAY</p>
          <h1>{product.companyName}</h1>
          <p className="detail-tagline">{product.tagline}</p>
        </div>
      </div>

      <div className="product-detail-content">
        <section className="detail-main" aria-label={`${product.companyName} product information`}>
          <div className="detail-section-heading"><p className="eyebrow">ABOUT THE PRODUCT</p><span>#{rank} on BannerSquare</span></div>
          <h2>{product.companyName}</h2>
          <p className="detail-description">{product.tagline}</p>
          <p className="detail-note">{product.description || 'More product information will appear here when the brand adds a full description to its listing.'}</p>

          <section className="detail-media" aria-labelledby="detail-media-title">
            <div className="detail-section-heading"><p className="eyebrow" id="detail-media-title">PRODUCT GALLERY</p><span>{product.screenshotUrls.length} images</span></div>
            {product.screenshotUrls.length ? <div className="detail-gallery">{product.screenshotUrls.map((url) => <img key={url} src={url} alt={`${product.name} product screenshot`} />)}</div> : <div className="detail-empty-media"><span aria-hidden="true">▧</span><p>Product screenshots haven’t been added yet.</p></div>}
          </section>
        </section>

        <aside className="detail-aside" aria-label="Product listing details">
          <section className="detail-info-card">
            <p className="eyebrow">LISTING DETAILS</p>
            <dl>
              <div><dt>Company</dt><dd>{product.companyName}</dd></div>
              <div><dt>Board position</dt><dd>#{rank}</dd></div>
              <div><dt>BannerSquare votes</dt><dd>{product.voteCount}</dd></div>
              <div><dt>Board eligibility</dt><dd>{rank <= 30 ? 'On the board' : 'Outside the top 30'}</dd></div>
              <div><dt>Product Hunt rank</dt><dd>#{product.launchRank} · {product.launchVotes} points</dd></div>
              <div><dt>Ranking snapshot</dt><dd>{product.launchSnapshotDate ?? '2026-12-23'}</dd></div>
              <div><dt>Source</dt><dd><a href="https://www.producthunt.com/?stream=top" target="_blank" rel="noreferrer">Product Hunt daily launches ↗</a></dd></div>
              <div><dt>Website</dt><dd>{product.website ? <a href={product.website} target="_blank" rel="noreferrer">Visit website ↗</a> : 'Not provided'}</dd></div>
              <div><dt>Category</dt><dd>{product.category}</dd></div>
            </dl>
            <ProductVoteButton productId={product.id} productName={product.companyName} voteCount={product.voteCount} isAuthenticated={Boolean(userId)} initiallyVoted={votedProductIds.includes(product.id)} autoVote={query.vote === '1'} />
          </section>
          <p className="detail-bid-note">The 30 products with the most community votes appear on the board. Higher ranks receive larger blocks.</p>
        </aside>
      </div>
    </main>
  );
}
