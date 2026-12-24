'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Advertisement } from '@/lib/ads';
import { ProductSubmissionModal } from './product-submission-modal';
import { ProductVoteButton } from './product-vote-button';
import { matchesSearchQuery } from '@/lib/search';
import { readPosterBids, startingBids } from '@/lib/poster-bid-data';

type ProductCatalogProps = { products: Advertisement[]; isAuthenticated: boolean; votedProductIds: string[]; openAddInitially?: boolean; searchQuery?: string; initialRanking?: 'votes' | 'bids' };

export function ProductCatalog({ products, isAuthenticated: initialAuthentication, votedProductIds, openAddInitially = false, searchQuery = '', initialRanking = 'votes' }: ProductCatalogProps) {
  const pageSize = 12;
  const query = searchQuery;
  const [modalOpen, setModalOpen] = useState(openAddInitially);
  const [ranking, setRanking] = useState<'votes' | 'bids'>(initialRanking);
  const [pageState, setPageState] = useState({ scope: '', page: 1 });
  const [bids, setBids] = useState<Record<string, number>>(() => startingBids(products));
  const closeModal = useCallback(() => setModalOpen(false), []);
  const filteredProducts = useMemo(() => products.filter((product) => matchesSearchQuery(product, query)
  ).sort((a, b) => ranking === 'votes'
    ? b.voteCount - a.voteCount || a.launchRank - b.launchRank
    : (bids[b.id] ?? 10) - (bids[a.id] ?? 10) || a.launchRank - b.launchRank), [bids, products, query, ranking]);
  const pageCount = Math.ceil(filteredProducts.length / pageSize);
  const pageScope = `${ranking}:${query.trim().toLocaleLowerCase()}`;
  const currentPage = pageState.scope === pageScope ? Math.min(pageState.page, Math.max(pageCount, 1)) : 1;
  const pageProducts = filteredProducts.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setBids(readPosterBids(products)));
    const refreshBids = () => setBids(readPosterBids(products));
    window.addEventListener('storage', refreshBids);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('storage', refreshBids); };
  }, [products]);

  function openAddProduct() {
    setModalOpen(true);
  }

  return (
    <>
      <section className="products-heading">
        <div>
          <p className="eyebrow">THE OPEN BOARD</p>
          <h1>Products</h1>
          <p className="page-intro">{ranking === 'votes' ? 'Vote for products you love. The 30 most voted products earn a spot on the board.' : 'Explore current poster bids and open a spot to place a higher offer.'}</p>
        </div>
        <button className="add-product-button" type="button" onClick={openAddProduct}>
          Add product <span aria-hidden="true">＋</span>
        </button>
      </section>
      {query.trim() && (
        <div className="catalog-search-bar">
          <p>Results for “{query.trim()}” — {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}</p>
          <Link href="/products">Clear search ×</Link>
        </div>
      )}
      <div className="product-ranking-bar">
        <div className="product-ranking-tabs" role="tablist" aria-label="Rank products by">
          <button type="button" role="tab" aria-selected={ranking === 'votes'} className={ranking === 'votes' ? 'is-active' : ''} onClick={() => setRanking('votes')}>Top Votes</button>
          <button type="button" role="tab" aria-selected={ranking === 'bids'} className={ranking === 'bids' ? 'is-active' : ''} onClick={() => setRanking('bids')}>Top Bids</button>
        </div>
        <span>
          {filteredProducts.length === 0 ? '0 products' : `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, filteredProducts.length)} of ${filteredProducts.length} products`}
        </span>
      </div>
      <section className="product-grid" aria-label="Advertised products">
        {pageProducts.map((product) => {
          const rank = filteredProducts.findIndex((item) => item.id === product.id) + 1;
          return (
            <article key={product.id} className={`product-card product-card--${product.theme}`}>
              <span className="product-rank">#{rank}</span>
              <span className="product-logo" aria-hidden="true">
                {product.imageUrl ? <Image src={`${product.imageUrl}?auto=format&fit=crop&w=256&h=256`} alt="" fill sizes="44px" unoptimized /> : product.initials}
              </span>
              <div className="product-details">
                <div className="product-details-copy"><h2>{product.companyName}</h2><p>{product.tagline}</p></div>
                {ranking === 'votes'
                  ? <ProductVoteButton productId={product.id} productName={product.companyName} voteCount={product.voteCount} isAuthenticated={initialAuthentication} initiallyVoted={votedProductIds.includes(product.id)} />
                  : <Link className="catalog-bid-button" href={`/poster?spot=${encodeURIComponent(product.id)}&returnTo=${encodeURIComponent(`/products?bids=1${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ''}`)}`}><span>Get this spot</span><strong>${bids[product.id] ?? 10}</strong></Link>}
              </div>
            </article>
          );
        })}
        {filteredProducts.length === 0 && <p className="products-empty">No products match “{query}”.</p>}
      </section>
      {pageCount > 1 && <nav className="catalog-pagination" aria-label="Product pages">
        <button type="button" className="catalog-page-button catalog-page-direction" onClick={() => setPageState({ scope: pageScope, page: Math.max(1, currentPage - 1) })} disabled={currentPage === 1} aria-label="Previous page">← <span>Previous</span></button>
        <div className="catalog-page-numbers" aria-label={`Page ${currentPage} of ${pageCount}`}>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
            <button key={pageNumber} type="button" className={`catalog-page-button${pageNumber === currentPage ? ' is-current' : ''}`} onClick={() => setPageState({ scope: pageScope, page: pageNumber })} aria-current={pageNumber === currentPage ? 'page' : undefined} aria-label={`Page ${pageNumber}`}>{pageNumber}</button>
          ))}
        </div>
        <button type="button" className="catalog-page-button catalog-page-direction" onClick={() => setPageState({ scope: pageScope, page: Math.min(pageCount, currentPage + 1) })} disabled={currentPage === pageCount} aria-label="Next page"><span>Next</span> →</button>
      </nav>}
      {modalOpen && <ProductSubmissionModal onClose={closeModal} isAuthenticated={initialAuthentication} googleReturnPath="/products?add=1" />}
    </>
  );
}
