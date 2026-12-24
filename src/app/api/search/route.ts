import { advertisements } from '@/lib/ads';
import { normalizeSearch, rankSearchResults, type SearchableProduct } from '@/lib/search';
import { mysqlQuery } from '@/lib/server/mysql';
import type { ProductRow } from '@/lib/server/product-repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CACHE = 'public, s-maxage=10, stale-while-revalidate=30';

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

type ApiResult = {
  id: string;
  companyName: string;
  tagline: string;
  initials: string;
  voteCount: number;
  theme: string;
  launchRank: number;
  imageUrl?: string;
  category?: string;
};

function toApiResult(p: SearchableProduct): ApiResult {
  return {
    id: p.id,
    companyName: p.companyName,
    tagline: p.tagline,
    initials: p.initials,
    voteCount: p.voteCount,
    theme: p.theme,
    launchRank: p.launchRank,
    imageUrl: p.imageUrl,
    category: p.category,
  };
}

async function searchMysql(query: string, limit: number): Promise<ApiResult[]> {
  if (!query) {
    const rows = await mysqlQuery<ProductRow[]>(
      "SELECT id, name, company_name, tagline, initials, vote_count, theme, website, category, description, screenshot_paths, status, logo_path, launch_rank, launch_votes, launch_source, launch_snapshot_date, image_url FROM products WHERE status = 'active' ORDER BY vote_count DESC, launch_rank ASC, id ASC LIMIT ?",
      [limit],
    );
    return rows.map((r) => ({
      id: r.id, companyName: r.company_name, tagline: r.tagline, initials: r.initials,
      voteCount: Number(r.vote_count ?? 0), theme: r.theme, launchRank: Number(r.launch_rank ?? 999),
      imageUrl: r.image_url ?? (r.logo_path ? `/api/media/${encodeURIComponent(r.logo_path)}` : undefined), category: r.category,
    }));
  }

  const tokens = normalizeSearch(query).split(/\s+/).filter(Boolean).slice(0, 4);
  // Candidate fetch: LIKE on the first token keeps the DB scan small, ranking
  // (prefix vs. contains vs. tagline) happens in JS where it's cheap.
  const pattern = `%${escapeLike(tokens[0] ?? query)}%`;
  const rows = await mysqlQuery<ProductRow[]>(
    `SELECT id, name, company_name, tagline, initials, vote_count, theme, website, category, description, screenshot_paths, status, logo_path, launch_rank, launch_votes, launch_source, launch_snapshot_date, image_url
     FROM products
     WHERE status = 'active' AND (company_name LIKE ? ESCAPE '\\\\' OR tagline LIKE ? ESCAPE '\\\\' OR category LIKE ? ESCAPE '\\\\' OR id LIKE ? ESCAPE '\\\\')
     ORDER BY vote_count DESC, launch_rank ASC LIMIT 60`,
    [pattern, pattern, pattern, pattern],
  );
  const candidates: SearchableProduct[] = rows.map((r) => ({
    id: r.id, companyName: r.company_name, tagline: r.tagline, initials: r.initials,
    voteCount: Number(r.vote_count ?? 0), theme: r.theme, launchRank: Number(r.launch_rank ?? 999),
    imageUrl: r.image_url ?? (r.logo_path ? `/api/media/${encodeURIComponent(r.logo_path)}` : undefined), category: r.category,
  }));
  return rankSearchResults(candidates, query, limit).map(toApiResult);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') ?? '').slice(0, 80);
  const limitParam = Number(url.searchParams.get('limit') ?? 8);
  const limit = Number.isFinite(limitParam) ? Math.min(30, Math.max(1, Math.floor(limitParam))) : 8;

  try {
    let results: ApiResult[];
    if (!process.env.MYSQL_URL && process.env.NODE_ENV !== 'production') {
      results = rankSearchResults(advertisements, q, limit).map(toApiResult);
    } else {
      try {
        results = await searchMysql(q, limit);
      } catch (dbError) {
        // Search must never hard-fail the header — fall back to the demo index.
        console.error('Search DB query failed, using demo fallback', dbError);
        results = rankSearchResults(advertisements, q, limit).map(toApiResult);
      }
    }
    return Response.json(
      { query: q, results },
      { headers: { 'cache-control': CACHE, 'content-type': 'application/json; charset=utf-8' } },
    );
  } catch (error) {
    console.error('Search failed', error);
    return Response.json({ query: q, results: [] }, { status: 200, headers: { 'cache-control': 'no-store' } });
  }
}
