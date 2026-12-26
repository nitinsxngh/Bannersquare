import type { CSSProperties } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ProductVoteButton } from './product-vote-button';
import type { BoardPlacement } from '@/lib/board-layout';

type AdBlockProps = { placement: BoardPlacement; isAuthenticated: boolean; initiallyVoted: boolean };

export function AdBlock({ placement, isAuthenticated, initiallyVoted }: AdBlockProps) {
  const { ad, x, y, width, height, pixelSize, role } = placement;
  const compact = width < 180 || pixelSize < 100;
  const style = {
    left: `${x}px`,
    top: `${y}px`,
    width: `${width}px`,
    height: `${height}px`,
  } as CSSProperties;

  return (
    <article
      className={`board-tile board-tile--${ad.theme} ${compact ? 'board-tile--compact' : ''} ${role ? `board-tile--${role}` : ''}`}
      style={style}
      aria-label={`${ad.companyName}, ${ad.voteCount} votes`}
    >
      {ad.imageUrl && <Image className="board-tile-image" src={`${ad.imageUrl}?auto=format&fit=crop&w=1200&h=1200`} alt="" aria-hidden="true" fill sizes="(max-width: 700px) 50vw, 25vw" unoptimized />}
      <Link className="board-tile-link" href={`/products/${ad.id}`} aria-label={`View ${ad.companyName} product details`} />
      {role === 'top' && <span className="top-spot">Top spot</span>}
      <div className="tile-copy">
        <h2 className="tile-name">{ad.companyName}</h2>
        <p className="tile-tagline">{ad.tagline}</p>
        <ProductVoteButton productId={ad.id} productName={ad.companyName} voteCount={ad.voteCount} isAuthenticated={isAuthenticated} initiallyVoted={initiallyVoted} compact={compact} />
      </div>
      {!compact && <span className="tile-mark" aria-hidden="true">{ad.initials}</span>}
    </article>
  );
}
