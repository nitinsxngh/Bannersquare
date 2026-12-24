import type { Advertisement } from './ads';

export const posterBidStorageKey = 'bannersquare-poster-bids';
const openingBids = [100, 78, 64, 53, 46, 39, 34, 29, 24, 22, ...Array<number>(20).fill(20)];

export function startingBids(products: Advertisement[]) {
  return Object.fromEntries(products.map((product) => [product.id, openingBids[product.launchRank - 1] ?? 10]));
}

export function readPosterBids(products: Advertisement[]) {
  const initial = startingBids(products);
  try {
    const saved = localStorage.getItem(posterBidStorageKey);
    if (!saved) return initial;
    const parsed = JSON.parse(saved) as Record<string, unknown>;
    for (const product of products) {
      const bid = parsed[product.id];
      if (Number.isSafeInteger(bid) && Number(bid) >= 10) initial[product.id] = Number(bid);
    }
  } catch {
    localStorage.removeItem(posterBidStorageKey);
  }
  return initial;
}
