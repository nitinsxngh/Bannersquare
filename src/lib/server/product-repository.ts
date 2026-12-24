import 'server-only';
import { type RowDataPacket } from 'mysql2/promise';
import { advertisements, type Advertisement } from '@/lib/ads';
import { mysqlQuery } from './mysql';

export type ProductRecord = Advertisement & {
  name: string;
  website: string | null;
  category: string;
  description: string;
  logoUrl: string | null;
  screenshotUrls: string[];
  status: 'pending_review' | 'active' | 'rejected';
  launchSnapshotDate?: string;
};

export type ProductRow = RowDataPacket & {
  id: string; name: string; company_name: string; tagline: string; initials: string;
  vote_count: number; theme: Advertisement['theme']; website: string | null;
  category: string; description: string; screenshot_paths: string[] | string | null;
  status: ProductRecord['status']; logo_path: string | null;
  launch_rank: number; launch_votes: number; launch_source: 'Product Hunt'; launch_snapshot_date: string | null;
  image_url: string | null;
};

function parseScreenshots(value: ProductRow['screenshot_paths']): string[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return [];
  try { const parsed: unknown = JSON.parse(value); return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []; }
  catch { return []; }
}

function mediaUrl(path: string | null) {
  return path ? `/api/media/${encodeURIComponent(path)}` : null;
}

function fromRow(row: ProductRow): ProductRecord {
  return {
    id: row.id, name: row.name, companyName: row.company_name, tagline: row.tagline,
    initials: row.initials, voteCount: Number(row.vote_count ?? 0), theme: row.theme,
    website: row.website, category: row.category, description: row.description,
    logoUrl: mediaUrl(row.logo_path), screenshotUrls: parseScreenshots(row.screenshot_paths).map((path) => mediaUrl(path)!).filter(Boolean),
    status: row.status, launchRank: Number(row.launch_rank ?? 999), launchVotes: Number(row.launch_votes ?? 0),
    launchSource: row.launch_source ?? 'Product Hunt', launchSnapshotDate: row.launch_snapshot_date ?? '2026-12-23',
    imageUrl: row.image_url ?? undefined,
  };
}

function demoProducts(): ProductRecord[] {
  return advertisements.map((ad) => ({ ...ad, name: ad.companyName, website: null, category: 'Product Hunt launch', description: ad.tagline, logoUrl: null, screenshotUrls: [], status: 'active' }));
}

export async function listActiveProducts(): Promise<ProductRecord[]> {
  if (!process.env.MYSQL_URL && process.env.NODE_ENV !== 'production') return demoProducts();
  const rows = await mysqlQuery<ProductRow[]>('SELECT * FROM products WHERE status = \'active\' ORDER BY vote_count DESC, created_at ASC, id ASC');
  return rows.map(fromRow);
}

export async function getActiveProduct(id: string): Promise<ProductRecord | null> {
  if (!process.env.MYSQL_URL && process.env.NODE_ENV !== 'production') return demoProducts().find((product) => product.id === id) ?? null;
  const rows = await mysqlQuery<ProductRow[]>('SELECT * FROM products WHERE id = ? AND status = \'active\' LIMIT 1', [id]);
  return rows[0] ? fromRow(rows[0]) : null;
}

export async function getActiveProductHead(id: string): Promise<Pick<ProductRecord, 'id' | 'companyName' | 'tagline'> | null> {
  if (!process.env.MYSQL_URL && process.env.NODE_ENV !== 'production') {
    const ad = advertisements.find((item) => item.id === id);
    return ad ? { id: ad.id, companyName: ad.companyName, tagline: ad.tagline } : null;
  }
  const rows = await mysqlQuery<Array<RowDataPacket & { id: string; company_name: string; tagline: string }>>(
    'SELECT id, company_name, tagline FROM products WHERE id = ? AND status = \'active\' LIMIT 1', [id],
  );
  return rows[0] ? { id: rows[0].id, companyName: rows[0].company_name, tagline: rows[0].tagline } : null;
}

export type AccountSubmission = RowDataPacket & {
  id: string; product_name: string; company_name: string; tagline: string;
  status: 'pending_review' | 'active' | 'rejected'; created_at: string;
};

export async function listAccountSubmissions(accountId: string): Promise<AccountSubmission[]> {
  return mysqlQuery<AccountSubmission[]>(
    'SELECT id, product_name, company_name, tagline, status, created_at FROM product_submissions WHERE owner_id = ? ORDER BY created_at DESC', [accountId],
  );
}
