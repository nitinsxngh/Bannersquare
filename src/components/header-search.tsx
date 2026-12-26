'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { highlightSegments, normalizeSearch, rankSearchResults, type SearchableProduct } from '@/lib/search';

type ApiProduct = SearchableProduct & { category?: string };

const RECENT_KEY = 'bannersquare:recent-searches';
const DEBOUNCE_MS = 120;
const SUGGESTION_LIMIT = 8;

function Highlighted({ text, query }: { text: string; query: string }) {
  const segments = useMemo(() => highlightSegments(text, query), [text, query]);
  return (
    <>
      {segments.map((segment, i) =>
        segment.match ? <mark key={i} className="search-highlight">{segment.text}</mark> : <span key={i}>{segment.text}</span>,
      )}
    </>
  );
}

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string').slice(0, 5) : [];
  } catch { return []; }
}

function saveRecent(term: string): string[] {
  const trimmed = term.trim();
  if (!trimmed) return loadRecent();
  const next = [trimmed, ...loadRecent().filter((item) => normalizeSearch(item) !== normalizeSearch(trimmed))].slice(0, 5);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}

export function HeaderSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [cache, setCache] = useState<Map<string, ApiProduct[]>>(() => new Map());
  // Independent: this state is local to the search bar only. Typing here never
  // filters the page underneath — only the suggestion dropdown reacts.
  const [input, setInput] = useState('');
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [localIndex, setLocalIndex] = useState<ApiProduct[]>([]);
  const [apiResults, setApiResults] = useState<{ query: string; results: ApiProduct[] } | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [recent, setRecent] = useState<string[]>(() => (typeof window === 'undefined' ? [] : loadRecent()));
  const [prevPathname, setPrevPathname] = useState(pathname);

  const normalizedInput = normalizeSearch(input);
  const hasQuery = normalizedInput.length > 0;

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  // --- Warm the local index once (tiny, ~30 rows) ---
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/search?limit=30', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { results?: ApiProduct[] } | null) => {
        if (data?.results) {
          setLocalIndex(data.results);
          setCache((prev) => new Map(prev).set('', data.results!));
        }
      })
      .catch(() => { /* offline — API-per-query path still works */ });
    return () => controller.abort();
  }, []);

  // --- ⌘K / Ctrl+K / "/" focuses search from anywhere ---
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (event.key === '/' && !isTyping) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // --- Close on outside pointer down ---
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open ]);

  // --- Debounced, cached, abortable API search ---
  useEffect(() => {
    if (!open) return;
    const key = normalizedInput;
    if (cache.has(key)) return;
    const timer = setTimeout(() => {
      setIsFetching(true);
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      fetch(`/api/search?q=${encodeURIComponent(input.trim())}&limit=${SUGGESTION_LIMIT}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { results?: ApiProduct[] } | null) => {
          if (controller.signal.aborted) return;
          const results = data?.results ?? [];
          setCache((prev) => (prev.size > 40 ? new Map([[key, results]]) : new Map(prev).set(key, results)));
          setApiResults({ query: key, results });
        })
        .catch(() => { /* aborted or offline — instant local results remain visible */ })
        .finally(() => { if (!controller.signal.aborted) setIsFetching(false); });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input, normalizedInput, open, cache]);

  // Instant local results keep the dropdown feeling zero-latency while the API settles.
  const instantResults = useMemo(
    () => (localIndex.length ? rankSearchResults(localIndex, input, SUGGESTION_LIMIT) : []),
    [localIndex, input],
  );

  const suggestions = useMemo<ApiProduct[]>(() => {
    if (!hasQuery) return instantResults.slice(0, 6);
    const cached = cache.get(normalizedInput);
    if (cached) return cached;
    if (apiResults && apiResults.query === normalizedInput) return apiResults.results;
    return instantResults;
  }, [hasQuery, instantResults, apiResults, normalizedInput, cache]);

  const effectiveHighlighted = highlighted >= suggestions.length ? (suggestions.length ? 0 : -1) : highlighted;

  const showRecent = !hasQuery && recent.length > 0;
  const showDropdown = open && (hasQuery || suggestions.length > 0 || showRecent);

  const selectProduct = useCallback((product: ApiProduct) => {
    if (input.trim()) setRecent(saveRecent(input));
    setInput('');
    setHighlighted(-1);
    setOpen(false);
    router.push(`/products/${product.id}`);
  }, [input, router]);

  // Submitting is the only action that affects a page: it opens the Products
  // page as a results view via ?q=, instead of live-filtering the current page.
  const submitSearch = useCallback(() => {
    const term = input.trim();
    if (term) setRecent(saveRecent(term));
    setOpen(false);
    inputRef.current?.blur();
    router.push(term ? `/products?q=${encodeURIComponent(term)}` : '/products');
  }, [input, router]);

  const applyRecent = useCallback((term: string) => {
    setInput(term);
    setHighlighted(0);
    inputRef.current?.focus();
  }, []);

  const clearSearch = useCallback(() => {
    setInput('');
    setHighlighted(-1);
    inputRef.current?.focus();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) { setOpen(true); return; }
      setHighlighted((prev) => (suggestions.length ? (prev + 1) % suggestions.length : -1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlighted((prev) => (suggestions.length ? (prev <= 0 ? suggestions.length - 1 : prev - 1) : -1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (open && effectiveHighlighted >= 0 && suggestions[effectiveHighlighted]) selectProduct(suggestions[effectiveHighlighted]);
      else submitSearch();
    } else if (event.key === 'Escape') {
      if (open) { event.preventDefault(); setOpen(false); }
      else clearSearch();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  const statusText = !showDropdown
    ? ''
    : isFetching && suggestions.length === 0
      ? 'Searching…'
      : hasQuery
        ? suggestions.length ? `${suggestions.length} result${suggestions.length === 1 ? '' : 's'} for ${input.trim()}` : `No results for ${input.trim()}`
        : 'Popular products';

  return (
    <div className="header-search-wrap" ref={wrapperRef}>
      <div className={`header-search${showDropdown ? ' is-open' : ''}`}>
        <span className="header-search-icon" aria-hidden="true">⌕</span>
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-activedescendant={effectiveHighlighted >= 0 ? `${listboxId}-${effectiveHighlighted}` : undefined}
          aria-autocomplete="list"
          aria-label="Search products"
          type="search"
          placeholder="Search products"
          value={input}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => { setInput(event.target.value); setOpen(true); setHighlighted(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {input
          ? <button type="button" className="header-search-clear" aria-label="Clear search" onClick={clearSearch}>×</button>
          : <kbd className="header-search-kbd" aria-hidden="true">⌘K</kbd>}
      </div>

      {showDropdown && (
        <div className="search-dropdown" role="presentation">
          <p className="search-status" role="status" aria-live="polite">{statusText}</p>

          {showRecent && (
            <div className="search-section">
              <div className="search-section-head">
                <span>Recent</span>
                <button
                  type="button"
                  className="search-clear-recent"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => { try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ } setRecent([]); }}
                >
                  Clear
                </button>
              </div>
              <div className="search-recent-list">
                {recent.map((term) => (
                  <button
                    key={term}
                    type="button"
                    className="search-recent-chip"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => applyRecent(term)}
                  >
                    <span aria-hidden="true">↺</span> {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!hasQuery && suggestions.length > 0 && (
            <p className="search-section-label" id={`${listboxId}-label`}>Trending now</p>
          )}

          {suggestions.length > 0 && (
            <ul className="search-results" role="listbox" id={listboxId} aria-label="Product suggestions">
              {suggestions.map((product, index) => (
                <li
                  key={product.id}
                  id={`${listboxId}-${index}`}
                  role="option"
                  aria-selected={index === effectiveHighlighted}
                  className={`search-result${index === effectiveHighlighted ? ' is-highlighted' : ''}`}
                  onMouseDown={(event) => { event.preventDefault(); selectProduct(product); }}
                  onMouseEnter={() => setHighlighted(index)}
                >
                  <span className={`search-result-avatar board-tile--${product.theme}`} aria-hidden="true">
                    {product.imageUrl
                      ? <Image className="search-result-avatar-img" src={`${product.imageUrl}${product.imageUrl.includes('?') ? '&' : '?'}auto=format&fit=crop&w=96&h=96`} alt="" fill sizes="36px" unoptimized />
                      : product.initials}
                  </span>
                  <span className="search-result-copy">
                    <span className="search-result-name"><Highlighted text={product.companyName} query={input} /></span>
                    <span className="search-result-tagline"><Highlighted text={product.tagline} query={input} /></span>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {hasQuery && suggestions.length === 0 && !isFetching && (
            <div className="search-empty">
              <p>No products match “{input.trim()}”.</p>
              <p className="search-empty-hint">Try a product name, or check the spelling.</p>
            </div>
          )}

          {hasQuery && isFetching && suggestions.length === 0 && (
            <div className="search-empty" aria-hidden="true"><p>Searching…</p></div>
          )}

          {hasQuery && suggestions.length > 0 && (
            <button
              type="button"
              className="search-see-all"
              onMouseDown={(event) => event.preventDefault()}
              onClick={submitSearch}
            >
              <span>See all results for “{input.trim()}”</span>
              <span className="search-see-all-hint" aria-hidden="true">↵ Enter</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
