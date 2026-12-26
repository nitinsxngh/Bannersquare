'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

type DashboardListing = {
  id: string;
  name: string;
  companyName: string;
  tagline: string;
  initials: string;
  voteCount: number | null;
  status: 'active' | 'pending_review' | 'rejected';
  createdAt: string;
  type: 'listing' | 'submission';
};

type Filter = 'all' | 'active' | 'pending_review' | 'rejected';

const filterLabels: Record<Filter, string> = {
  all: 'All products',
  active: 'Live',
  pending_review: 'In review',
  rejected: 'Needs updates',
};

function dateLabel(value: string) {
  const datePart = value.slice(0, 10);
  const [year, month, day] = datePart.split('-');
  return year && month && day ? `${month}/${day}/${year}` : 'Date unavailable';
}

export function AccountProductsDashboard({ listings }: { listings: DashboardListing[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [pageState, setPageState] = useState({ scope: '', page: 1 });
  const pageSize = 8;
  const counts = useMemo(() => ({
    all: listings.length,
    active: listings.filter((listing) => listing.status === 'active').length,
    pending_review: listings.filter((listing) => listing.status === 'pending_review').length,
    rejected: listings.filter((listing) => listing.status === 'rejected').length,
  }), [listings]);
  const matching = useMemo(() => listings.filter((listing) => {
    const matchesFilter = filter === 'all' || listing.status === filter;
    const matchesQuery = `${listing.name} ${listing.companyName} ${listing.tagline}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
    return matchesFilter && matchesQuery;
  }), [filter, listings, query]);
  const pageCount = Math.ceil(matching.length / pageSize);
  const scope = `${filter}:${query.trim().toLocaleLowerCase()}`;
  const page = pageState.scope === scope ? Math.min(pageState.page, Math.max(1, pageCount)) : 1;
  const visible = matching.slice((page - 1) * pageSize, page * pageSize);

  return (
    <section className="account-products-dashboard" aria-labelledby="account-products-title">
      <header className="account-products-header">
        <div>
          <p className="eyebrow">YOUR WORKSPACE</p>
          <h1 id="account-products-title">Your products</h1>
          <p>Manage your listings, check their status, and keep product details up to date.</p>
        </div>
        <Link className="account-product-new" href="/products/new"><span aria-hidden="true">＋</span> Add a product</Link>
      </header>

      <section className="account-product-metrics" aria-label="Product overview">
        <article><span>Total products</span><strong>{counts.all}</strong><small>Listings and submissions</small></article>
        <article><span>Live on the board</span><strong>{counts.active}</strong><small>Visible to the community</small></article>
        <article><span>In review</span><strong>{counts.pending_review}</strong><small>Awaiting a review</small></article>
      </section>

      <section className="account-products-panel" aria-label="Manage product listings">
        <div className="account-products-panel-heading">
          <div><h2>Listings</h2><p>Search and manage the products linked to your account.</p></div>
          <label className="account-product-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your products" aria-label="Search your products" /></label>
        </div>
        <div className="account-product-filters" role="group" aria-label="Filter products">
          {(Object.keys(filterLabels) as Filter[]).map((key) => <button key={key} type="button" aria-pressed={filter === key} className={filter === key ? 'is-active' : ''} onClick={() => setFilter(key)}>
            {filterLabels[key]} <span>{counts[key]}</span>
          </button>)}
        </div>
        <div className="account-products-list" aria-live="polite">
          {visible.map((listing) => <article className="account-product-item" key={`${listing.type}-${listing.id}`}>
            <span className="account-product-item-mark" aria-hidden="true">{listing.initials || listing.companyName.slice(0, 1)}</span>
            <div className="account-product-item-copy">
              <div className="account-product-title-line"><h3>{listing.name}</h3><span className={`account-product-status account-product-status--${listing.status}`}>{listing.status === 'active' ? 'Live' : listing.status === 'pending_review' ? 'In review' : 'Needs updates'}</span></div>
              <p className="account-product-company">{listing.companyName}</p>
              <p className="account-product-tagline">{listing.tagline}</p>
              <div className="account-product-item-meta"><span>{listing.type === 'listing' ? 'Board listing' : 'Product submission'}</span><span aria-hidden="true">·</span><span>{dateLabel(listing.createdAt)}</span>{listing.voteCount !== null && <><span aria-hidden="true">·</span><span>{listing.voteCount} votes</span></>}</div>
            </div>
            <div className="account-product-item-actions">
              {listing.type === 'listing' ? <>
                <Link className="account-product-action" href={`/products/${encodeURIComponent(listing.id)}`}>View listing</Link>
                <Link className="account-product-action account-product-action--primary" href={`/account/products/${encodeURIComponent(listing.id)}/edit`}>Edit details</Link>
              </> : <span className="account-product-review-note">We’ll update you after review</span>}
            </div>
          </article>)}
          {visible.length === 0 && <div className="account-products-no-results"><span aria-hidden="true">⌕</span><h3>No products found</h3><p>Try another search or choose a different status.</p></div>}
        </div>
        {pageCount > 1 && <nav className="account-products-pagination" aria-label="Your product pages">
          <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, matching.length)} of {matching.length}</span>
          <div>
            <button type="button" onClick={() => setPageState({ scope, page: Math.max(1, page - 1) })} disabled={page === 1} aria-label="Previous page">←</button>
            <span>Page {page} of {pageCount}</span>
            <button type="button" onClick={() => setPageState({ scope, page: Math.min(pageCount, page + 1) })} disabled={page === pageCount} aria-label="Next page">→</button>
          </div>
        </nav>}
      </section>
    </section>
  );
}
