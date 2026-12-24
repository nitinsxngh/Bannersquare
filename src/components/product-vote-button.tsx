'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ProductAccessModal } from './product-access-modal';

type ProductVoteButtonProps = {
  productId: string;
  productName?: string;
  voteCount: number;
  isAuthenticated: boolean;
  initiallyVoted?: boolean;
  compact?: boolean;
  autoVote?: boolean;
};

export function ProductVoteButton({ productId, productName = 'this product', voteCount: initialVoteCount, isAuthenticated, initiallyVoted = false, compact = false, autoVote = false }: ProductVoteButtonProps) {
  const [voteCount, setVoteCount] = useState(initialVoteCount);
  const [voted, setVoted] = useState(initiallyVoted);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSession, setHasSession] = useState(isAuthenticated);
  const [authOpen, setAuthOpen] = useState(autoVote && !isAuthenticated);
  const autoVoteStarted = useRef(false);

  const castVote = useCallback(async () => {
    if (loading || voted) return false;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/votes', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ productId }),
      });
      const result = await response.json() as { voteCount?: number; alreadyVoted?: boolean; error?: string };
      if (!response.ok) {
        if (response.status === 401) {
          setHasSession(false);
          setAuthOpen(true);
        }
        throw new Error(result.error || 'Your vote could not be saved.');
      }
      setVoteCount(result.voteCount ?? initialVoteCount);
      setVoted(true);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your vote could not be saved.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [initialVoteCount, loading, productId, voted]);

  useEffect(() => {
    if (!autoVote || autoVoteStarted.current) return;
    autoVoteStarted.current = true;
    if (hasSession) window.setTimeout(() => { void castVote(); }, 0);
  }, [autoVote, castVote, hasSession]);

  function handleVoteClick() {
    if (!hasSession) {
      setAuthOpen(true);
      return;
    }
    void castVote();
  }

  async function handleAuthenticated() {
    setHasSession(true);
    const success = await castVote();
    if (success) setAuthOpen(false);
  }

  return (
    <>
      <span className={`vote-control${compact ? ' vote-control--compact' : ''}`}>
        <button className="product-vote-button" type="button" onClick={handleVoteClick} disabled={loading || voted} aria-label={voted ? `You voted. ${voteCount} votes` : `Vote for this product. ${voteCount} votes`}>
          <span aria-hidden="true">{voted ? '✓' : '↑'}</span>
          <strong>{voteCount}</strong>
          {!compact && <span>{loading ? 'Saving…' : voted ? 'Voted' : 'Vote'}</span>}
        </button>
        {error && <span className="vote-error" role="status">{error}</span>}
      </span>
      {authOpen && <ProductAccessModal
        onClose={() => setAuthOpen(false)}
        onAuthenticated={() => { void handleAuthenticated(); }}
        googleReturnPath={`/products/${encodeURIComponent(productId)}?vote=1`}
        headingTitle={`Sign in to vote for ${productName}`}
        signInDescription="Sign in or create an account to cast your vote."
        registerDescription="Create an account to vote for this product."
        successMessage="Signed in. Casting your vote…"
        googleEnabled={Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID)}
      />}
    </>
  );
}
