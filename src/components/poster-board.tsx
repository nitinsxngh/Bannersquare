'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Advertisement } from '@/lib/ads';
import { createBoardLayout, type BoardPlacement } from '@/lib/board-layout';
import { ProductAccessModal } from './product-access-modal';
import { posterBidStorageKey, readPosterBids, startingBids } from '@/lib/poster-bid-data';

function PosterBidModal({ product, currentBid, isAuthenticated, onClose, onAuthenticated, onSubmit }: {
  product: Advertisement;
  currentBid: number;
  isAuthenticated: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
  onSubmit: (bid: number) => void;
}) {
  const [hasSession, setHasSession] = useState(isAuthenticated);
  const [step, setStep] = useState(1);
  const [bid, setBid] = useState(currentBid + 1);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [tagline, setTagline] = useState('');
  const [website, setWebsite] = useState('');
  const [category, setCategory] = useState('Design & lifestyle');
  const [description, setDescription] = useState('');
  const [logo, setLogo] = useState<File | null>(null);
  const [screenshots, setScreenshots] = useState<File[]>([]);
  const [logoUrl, setLogoUrl] = useState('');
  const [screenshotUrls, setScreenshotUrls] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimer = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => onCloseRef.current(), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280);
  }, []);

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = oldOverflow; };
  }, []);

  useEffect(() => {
    if (!hasSession) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') requestClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [hasSession, requestClose]);

  useEffect(() => () => { if (closeTimer.current !== null) window.clearTimeout(closeTimer.current); }, []);

  useEffect(() => () => {
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    screenshotUrls.forEach((url) => URL.revokeObjectURL(url));
  }, [logoUrl, screenshotUrls]);

  function validateStep(target: number) {
    if (target === 1 && (!Number.isSafeInteger(bid) || bid <= currentBid)) {
      setError(`Your bid needs to be higher than $${currentBid}.`);
      return false;
    }
    if (target === 2 && (name.trim().length < 2 || company.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || tagline.trim().length < 5)) {
      setError('Add the product name, business name, a valid email, and a short description.');
      return false;
    }
    if (target === 3 && screenshots.length < 3) {
      setError('Add at least 3 product screenshots to continue.');
      return false;
    }
    setError('');
    return true;
  }

  function continueStep() {
    if (!validateStep(step)) return;
    setStep((current) => Math.min(4, current + 1));
  }

  function goToStep(target: number) {
    if (target <= step) {
      setError('');
      setStep(target);
      return;
    }

    // Tabs may jump ahead, so validate every step that would be skipped.
    for (let requiredStep = 1; requiredStep < target; requiredStep += 1) {
      if (!validateStep(requiredStep)) {
        setStep(requiredStep);
        return;
      }
    }
    setError('');
    setStep(target);
  }

  function handleScreenshotSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const allPicked = Array.from(input.files ?? []);
    const picked = allPicked.filter((file) => file.size <= 5 * 1024 * 1024).slice(0, 5 - screenshots.length);
    input.value = '';
    if (allPicked.some((file) => file.size > 5 * 1024 * 1024)) setError('Each screenshot must be smaller than 5 MB.');
    if (!picked.length) return;
    const next = [...screenshots, ...picked].slice(0, 5);
    setScreenshots(next);
    setScreenshotUrls(next.map((file) => URL.createObjectURL(file)));
    if (!allPicked.some((file) => file.size > 5 * 1024 * 1024)) setError('');
  }

  function removeScreenshot(index: number) {
    const next = screenshots.filter((_, currentIndex) => currentIndex !== index);
    setScreenshots(next);
    setScreenshotUrls(next.map((file) => URL.createObjectURL(file)));
  }

  function submit() {
    for (const requiredStep of [1, 2, 3]) if (!validateStep(requiredStep)) { setStep(requiredStep); return; }
    onSubmit(bid);
    setSubmitted(true);
  }

  if (!hasSession) return <ProductAccessModal
    onClose={onClose}
    onAuthenticated={() => { setHasSession(true); onAuthenticated(); }}
    googleReturnPath={`/poster?spot=${encodeURIComponent(product.id)}`}
    headingTitle={`Sign in to get ${product.companyName}’s spot`}
    signInDescription="Sign in or create an account to continue with your bid."
    registerDescription="Create an account to place a bid for this spot."
    successMessage="Signed in. Continue with your bid."
  />;

  return (
    <div className={`product-modal-backdrop${closing ? ' is-closing' : ''}`} onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}>
      <section className="product-modal poster-bid-modal" role="dialog" aria-modal="true" aria-labelledby="poster-bid-title">
        <div className="product-modal-heading">
          <div>
            <p className="eyebrow">BID FOR A SPOT</p>
            <h2 id="poster-bid-title">Get {product.companyName}’s spot</h2>
            <p>Current bid is ${currentBid}. Your opening bid is set to ${currentBid + 1}.</p>
          </div>
          <button className="modal-close" type="button" aria-label="Close bid panel" onClick={requestClose}>×</button>
        </div>

        <div className="poster-bid-content">
          <section className="poster-bid-panel" aria-labelledby="poster-step-title">
            {submitted ? <div className="poster-submitted-state"><span className="review-check" aria-hidden="true">✓</span><p className="submission-eyebrow">BID SUBMITTED</p><h3>Your bid is under review</h3><p>Thanks, {company || name}. We’ll review your bid and business details, then get back to you.</p><button className="secondary-button" type="button" onClick={requestClose}>Close</button></div> : <>
              <p className="submission-eyebrow">BID SUBMISSION <span>{step} / 4</span></p>
              <div className="submission-stepper poster-stepper" role="tablist" aria-label="Bid submission steps">
                {['Bid', 'Business details', 'Media', 'Review'].map((label, index) => <button key={label} type="button" role="tab" aria-selected={step === index + 1} className={`submission-step${step === index + 1 ? ' is-active' : ''}${step > index + 1 ? ' is-done' : ''}`} onClick={() => goToStep(index + 1)}><span>{step > index + 1 ? '✓' : `0${index + 1}`}</span>{label}</button>)}
              </div>
              <h3 id="poster-step-title">{step === 1 ? 'Make the next bid' : step === 2 ? 'Tell us about your business' : step === 3 ? 'Add your product visuals' : 'Review your bid'}</h3>
              <p className="poster-bid-copy">{step === 1 ? 'Your bid must be higher than the current bid. The winning spot stays active until someone places a higher bid.' : step === 2 ? 'These details help visitors understand the business taking this spot.' : step === 3 ? 'Add a logo and 3–5 screenshots for the listing.' : 'Check the bid and listing details before submitting.'}</p>

              {step === 1 && <div className="poster-step-fields"><label className="poster-bid-label" htmlFor="poster-opening-bid">Opening bid</label><div className="poster-bid-input"><span>$</span><input id="poster-opening-bid" type="number" min={currentBid + 1} step="1" value={bid} onChange={(event) => { setBid(Number(event.target.value)); setError(''); }} /></div><p className="poster-bid-footnote">Minimum next bid: ${currentBid + 1} · stays active until outbid.</p></div>}

              {step === 2 && <div className="poster-step-fields poster-business-grid">
                <label className="poster-bid-label">Product name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={48} placeholder="Your product" /></label>
                <label className="poster-bid-label">Business name<input value={company} onChange={(event) => setCompany(event.target.value)} maxLength={36} placeholder="Your business" /></label>
                <label className="poster-bid-label">Contact email<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" maxLength={254} placeholder="you@business.com" /></label>
                <label className="poster-bid-label poster-field-wide">One-line description<input value={tagline} onChange={(event) => setTagline(event.target.value)} maxLength={72} placeholder="What makes your product worth a look?" /></label>
              </div>}

              {step === 3 && <div className="poster-step-fields poster-media-fields">
                <div className="poster-business-grid"><label className="poster-bid-label">Website<input value={website} onChange={(event) => setWebsite(event.target.value)} type="url" placeholder="https://yourbusiness.com" /></label><label className="poster-bid-label">Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Design & lifestyle</option><option>Food & drink</option><option>Technology</option><option>Health & wellness</option><option>Home & outdoors</option><option>Other</option></select></label><label className="poster-bid-label poster-field-wide">About this product<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} maxLength={240} /></label></div>
                <label className="poster-upload-label">Brand logo <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (file && file.size > 5 * 1024 * 1024) { setError('Choose a logo smaller than 5 MB.'); return; } setError(''); setLogo(file); setLogoUrl(file ? URL.createObjectURL(file) : ''); }} /></label>
                <label className="poster-upload-label">Product screenshots · 3–5 required <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={handleScreenshotSelect} /><small>{screenshots.length} of 3–5 selected</small></label>
                {(logoUrl || screenshotUrls.length > 0) && <div className="upload-previews">{logoUrl && <figure><img src={logoUrl} alt="Logo preview" /><figcaption>Logo</figcaption></figure>}{screenshotUrls.map((url, index) => <figure key={`${url}-${index}`}><img src={url} alt={`Screenshot ${index + 1} preview`} /><figcaption>Screen {index + 1}<button type="button" className="remove-upload" aria-label={`Remove screenshot ${index + 1}`} onClick={() => removeScreenshot(index)}>×</button></figcaption></figure>)}</div>}
              </div>}

              {step === 4 && <div className="poster-review-list"><div><span>OPENING BID</span><strong>${bid}</strong><small>Current bid is ${currentBid}</small></div><div><span>BUSINESS</span><strong>{name} · {company}</strong><small>{email} · {tagline}</small></div><div><span>MEDIA</span><strong>{logo ? 'Logo added' : 'No logo'} · {screenshots.length} screenshots</strong><small>{website || category}</small></div></div>}
              {error && <p className="poster-bid-error" role="alert">{error}</p>}
              <div className="poster-step-actions">{step > 1 && <button className="secondary-button" type="button" onClick={() => { setError(''); setStep((value) => value - 1); }}>← Back</button>}{step < 4 ? <button className="review-button poster-submit-bid" type="button" onClick={continueStep}>Continue <span aria-hidden="true">→</span></button> : <button className="review-button poster-submit-bid" type="button" onClick={submit}>Submit bid for review <span aria-hidden="true">→</span></button>}</div>
            </>}
          </section>
          <aside className="poster-bid-preview">
            {product.imageUrl && <Image src={`${product.imageUrl}?auto=format&fit=crop&w=1000&h=700`} alt="" fill sizes="(max-width: 720px) 100vw, 35vw" unoptimized />}
            <div className="poster-bid-preview-shade" />
            <div className="poster-bid-preview-copy"><p className="submission-eyebrow">CURRENT HOLDER</p><h3>{product.companyName}</h3><p>{product.tagline}</p><span>CURRENT BID <strong>${currentBid}</strong></span></div>
          </aside>
        </div>
      </section>
    </div>
  );
}

function PosterBlock({ placement, currentBid, onGetSpot }: { placement: BoardPlacement; currentBid: number; onGetSpot: () => void }) {
  const { ad, x, y, width, height, pixelSize, role } = placement;
  const compact = width < 180 || pixelSize < 100;
  return (
    <article className={`board-tile board-tile--${ad.theme} poster-block ${compact ? 'board-tile--compact' : ''} ${role ? `board-tile--${role}` : ''}`} style={{ left: x, top: y, width, height }} aria-label={`${ad.companyName}, current bid $${currentBid}`}>
      {ad.imageUrl && <Image className="board-tile-image" src={`${ad.imageUrl}?auto=format&fit=crop&w=1200&h=1200`} alt="" aria-hidden="true" fill sizes="(max-width: 700px) 50vw, 25vw" unoptimized />}
      <Link className="board-tile-link" href={`/products/${ad.id}`} aria-label={`View ${ad.companyName} product details`} />
      {role === 'top' && <span className="top-spot">Top spot</span>}
      <div className="tile-copy">
        <h2 className="tile-name">{ad.companyName}</h2>
        <p className="tile-tagline">{ad.tagline}</p>
        <button className="tile-action" type="button" onClick={onGetSpot} aria-label={`Get ${ad.companyName}’s spot for more than $${currentBid}`}>
          {compact ? <><span aria-hidden="true">↗</span><strong>${currentBid}</strong></> : <><span>Get this spot</span><strong>${currentBid}</strong></>}
        </button>
      </div>
      {!compact && <span className="tile-mark" aria-hidden="true">{ad.initials}</span>}
    </article>
  );
}

export function PosterBoard({ products, isAuthenticated: initialAuthentication, initialProductId, returnTo }: { products: Advertisement[]; isAuthenticated: boolean; initialProductId?: string; returnTo?: string }) {
  const router = useRouter();
  const boardRef = useRef<HTMLElement>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(initialAuthentication);
  const [bids, setBids] = useState<Record<string, number>>(() => startingBids(products));
  const [storageReady, setStorageReady] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Advertisement | null>(() => products.find((product) => product.id === initialProductId) ?? null);
  const layoutProducts = useMemo(() => [...products].sort((a, b) => a.launchRank - b.launchRank).slice(0, 30).map((product) => ({ ...product, voteCount: bids[product.id] ?? 10 })), [products, bids]);
  const [placements, setPlacements] = useState<BoardPlacement[]>(() => createBoardLayout(1600, 900, layoutProducts));

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        setBids(readPosterBids(products));
      } catch { localStorage.removeItem(posterBidStorageKey); }
      setStorageReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [products]);

  useEffect(() => {
    if (!storageReady) return;
    try { localStorage.setItem(posterBidStorageKey, JSON.stringify(bids)); } catch { /* The preview still works without local storage. */ }
  }, [bids, storageReady]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const updateLayout = () => {
      const { width, height } = board.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      setPlacements(createBoardLayout(width, height, layoutProducts));
    };
    const observer = new ResizeObserver(updateLayout);
    observer.observe(board);
    updateLayout();
    return () => observer.disconnect();
  }, [layoutProducts]);

  const selectedBid = selectedProduct ? bids[selectedProduct.id] ?? 10 : 10;
  // Arriving from Products ("Get this spot") means closing the bid view should
  // take you back there, not leave you on the Poster. Arriving directly on the
  // Poster just closes in place.
  const closeSelected = useCallback(() => {
    const wasInitialSpot = Boolean(selectedProduct && selectedProduct.id === initialProductId);
    setSelectedProduct(null);
    if (returnTo && wasInitialSpot) router.replace(returnTo);
  }, [initialProductId, returnTo, router, selectedProduct]);
  return (
    <>
      <main className="board-shell poster-shell">
        <section ref={boardRef} className="board poster-board" aria-label="BannerSquare bid poster">
          {placements.map((placement) => <PosterBlock key={placement.ad.id} placement={placement} currentBid={bids[placement.ad.id] ?? 10} onGetSpot={() => setSelectedProduct(placement.ad)} />)}
        </section>
      </main>
      {selectedProduct && <PosterBidModal product={selectedProduct} currentBid={selectedBid} isAuthenticated={isAuthenticated} onClose={closeSelected} onAuthenticated={() => setIsAuthenticated(true)} onSubmit={(nextBid) => setBids((current) => ({ ...current, [selectedProduct.id]: nextBid }))} />}
    </>
  );
}
