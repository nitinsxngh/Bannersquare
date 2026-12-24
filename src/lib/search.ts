import type { Advertisement } from './ads';

export type SearchableProduct = Pick<
  Advertisement,
  'id' | 'companyName' | 'tagline' | 'initials' | 'voteCount' | 'theme' | 'launchRank' | 'imageUrl'
> & { category?: string };

export type SearchResult = SearchableProduct & { score: number };

const DIACRITICS = /[\u0300-\u036f]/g;

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(DIACRITICS, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function wordsOf(normalized: string): string[] {
  return normalized.split(/[\s\-_/]+/).filter(Boolean);
}

function scoreProduct(product: SearchableProduct, query: string, tokens: string[]): number {
  const company = normalizeSearch(product.companyName);
  const tagline = normalizeSearch(product.tagline);
  const category = product.category ? normalizeSearch(product.category) : '';
  const id = normalizeSearch(product.id.replace(/-/g, ' '));
  const companyWords = wordsOf(company);
  const taglineWords = wordsOf(tagline);

  let score = 0;

  if (company === query) score += 120;
  else if (company.startsWith(query)) score += 55;
  else if (company.includes(query)) score += 28;

  for (const token of tokens) {
    if (company === token) score += 80;
    else if (company.startsWith(token)) score += 48;
    else if (companyWords.some((w) => w.startsWith(token))) score += 36;
    else if (company.includes(token)) score += 22;

    if (taglineWords.some((w) => w.startsWith(token))) score += 14;
    else if (tagline.includes(token)) score += 7;

    if (category && category.includes(token)) score += 6;
    if (id.includes(token)) score += 10;
  }

  // Popularity is only a tie-breaker — relevance wins.
  score += Math.min(product.voteCount, 500) * 0.01;
  score -= product.launchRank * 0.001;
  return score;
}

export function rankSearchResults<T extends SearchableProduct>(
  products: readonly T[],
  rawQuery: string,
  limit = 8,
): Array<T & { score: number }> {
  const query = normalizeSearch(rawQuery);
  if (!query) {
    return [...products]
      .sort((a, b) => b.voteCount - a.voteCount || a.launchRank - b.launchRank || a.id.localeCompare(b.id))
      .slice(0, limit)
      .map((p) => ({ ...p, score: 0 }));
  }
  const tokens = wordsOf(query);
  const scored: Array<T & { score: number }> = [];
  for (const product of products) {
    const score = scoreProduct(product, query, tokens);
    if (score > 0) scored.push({ ...product, score });
  }
  scored.sort((a, b) => b.score - a.score || b.voteCount - a.voteCount || a.launchRank - b.launchRank);
  return scored.slice(0, limit);
}

/** Fast token-aware match used by the board / catalog filters. Every token must appear somewhere. */
export function matchesSearchQuery(product: SearchableProduct & { category?: string }, rawQuery: string): boolean {
  const query = normalizeSearch(rawQuery);
  if (!query) return true;
  const haystack = normalizeSearch(`${product.companyName} ${product.tagline} ${product.category ?? ''} ${product.id.replace(/-/g, ' ')}`);
  return wordsOf(query).every((token) => haystack.includes(token));
}

/** Split `text` into matched / unmatched segments for highlighting. Case-insensitive, token-aware. */
export function highlightSegments(text: string, rawQuery: string): Array<{ text: string; match: boolean }> {
  const query = normalizeSearch(rawQuery);
  if (!query || !text) return [{ text, match: false }];
  const tokens = wordsOf(query).filter((t) => t.length > 0);
  if (!tokens.length) return [{ text, match: false }];

  const lower = normalizeSearch(text);
  // Build a boolean mask over the *original* string. Normalisation preserves
  // length for the ASCII product names used here; fall back to plain text if not.
  if (lower.length !== text.length) return [{ text, match: false }];

  const mask = new Array<boolean>(text.length).fill(false);
  for (const token of tokens) {
    let from = 0;
    for (;;) {
      const idx = lower.indexOf(token, from);
      if (idx === -1) break;
      for (let i = idx; i < idx + token.length; i++) mask[i] = true;
      from = idx + token.length;
    }
  }
  const segments: Array<{ text: string; match: boolean }> = [];
  let current = '';
  let currentMatch = mask[0] ?? false;
  for (let i = 0; i < text.length; i++) {
    if (mask[i] === currentMatch) {
      current += text[i];
    } else {
      segments.push({ text: current, match: currentMatch });
      current = text[i];
      currentMatch = mask[i];
    }
  }
  if (current) segments.push({ text: current, match: currentMatch });
  return segments;
}
