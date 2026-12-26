'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Advertisement } from '@/lib/ads';
import { createBoardLayout, type BoardPlacement } from '@/lib/board-layout';
import { AdBlock } from './ad-block';

export function AdvertisingBoard({ products, isAuthenticated, votedProductIds }: { products: Advertisement[]; isAuthenticated: boolean; votedProductIds: string[] }) {
  const boardRef = useRef<HTMLElement>(null);
  const [placements, setPlacements] = useState<BoardPlacement[]>(() => createBoardLayout(1600, 900, products));
  const matchingAds = useMemo(() => [...products]
    .sort((a, b) => b.voteCount - a.voteCount || a.launchRank - b.launchRank || a.id.localeCompare(b.id)).slice(0, 30), [products]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const updateLayout = () => {
      const { width, height } = board.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      setPlacements(createBoardLayout(width, height, matchingAds));
    };
    const observer = new ResizeObserver(updateLayout);
    observer.observe(board);
    updateLayout();
    return () => observer.disconnect();
  }, [matchingAds]);

  return (
    <>
      <main className="board-shell">
        <section ref={boardRef} className="board" aria-label="BannerSquare advertising board">
          {placements.map((placement) => (
            <AdBlock key={placement.ad.id} placement={placement} isAuthenticated={isAuthenticated} initiallyVoted={votedProductIds.includes(placement.ad.id)} />
          ))}
          {placements.length === 0 && <p className="board-empty">No products on the board yet.</p>}
        </section>
      </main>
    </>
  );
}
