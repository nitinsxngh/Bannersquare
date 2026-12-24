import 'server-only';
import { createHmac, randomUUID } from 'node:crypto';
import { type RowDataPacket } from 'mysql2/promise';
import { requireSubmissionSecurityConfig } from './env';
import { mysqlQuery } from './mysql';
import { removeProductMedia, storeProductMedia } from './media-storage';

const categories = ['Design & lifestyle', 'Food & drink', 'Technology', 'Health & wellness', 'Home & outdoors', 'Other'];
const maxFileBytes = 5 * 1024 * 1024;
const maxRequestBytes = 32 * 1024 * 1024;

export class SubmissionError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export async function reserveSubmissionRequest(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) throw new SubmissionError('Cross-origin submissions are not accepted.', 403);
  const config = requireSubmissionSecurityConfig();
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? (process.env.NODE_ENV !== 'production' ? 'development-local' : null);
  if (!ip) throw new SubmissionError('The request could not be rate limited. Please retry.', 503);
  const ipHash = createHmac('sha256', config.rateLimitSecret).update(ip).digest('hex');
  await mysqlQuery(
    'INSERT INTO submission_rate_limits (ip_hash, count, window_started_at) VALUES (?, 1, UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE count = IF(window_started_at <= UTC_TIMESTAMP(3) - INTERVAL 1 MINUTE, 1, count + 1), window_started_at = IF(window_started_at <= UTC_TIMESTAMP(3) - INTERVAL 1 MINUTE, UTC_TIMESTAMP(3), window_started_at)',
    [ipHash],
  );
  const rows = await mysqlQuery<Array<RowDataPacket & { count: number }>>('SELECT count FROM submission_rate_limits WHERE ip_hash = ? LIMIT 1', [ipHash]);
  if (!rows[0] || Number(rows[0].count) > 5) throw new SubmissionError('Too many submissions. Please try again later.', 429);
}

function text(form: FormData, key: string, max: number) {
  const value = form.get(key);
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (trimmed.length > max) throw new SubmissionError(`${key} must be ${max} characters or fewer.`);
  return trimmed;
}

async function validateImage(file: File, accepted: string[]) {
  if (file.size <= 0 || file.size > maxFileBytes) throw new SubmissionError('Each image must be between 1 byte and 5 MB.');
  if (!accepted.includes(file.type)) throw new SubmissionError('Only PNG, JPEG, and WebP images are accepted.');
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const png = bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const webp = bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!png && !jpeg && !webp) throw new SubmissionError('The uploaded file content does not match a supported image format.');
}

function extension(type: string) { return type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'; }

export async function createSubmission(request: Request, form: FormData, userId: string) {
  const config = requireSubmissionSecurityConfig();
  const idempotencyKey = request.headers.get('idempotency-key') ?? '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) throw new SubmissionError('A valid idempotency key is required.');
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > maxRequestBytes) throw new SubmissionError('Submission exceeds the 32 MB limit.', 413);

  const name = text(form, 'name', 48);
  const companyName = text(form, 'company', 36);
  const tagline = text(form, 'tagline', 72);
  const email = text(form, 'contactEmail', 254).toLowerCase();
  const websiteInput = text(form, 'website', 2048);
  const description = text(form, 'description', 240);
  const category = text(form, 'category', 40);
  if (name.length < 2 || companyName.length < 2 || tagline.length < 5) throw new SubmissionError('Add a product name, company name, and a description.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new SubmissionError('Enter a valid contact email address.');
  if (!categories.includes(category)) throw new SubmissionError('Choose a valid product category.');

  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? (process.env.NODE_ENV !== 'production' ? 'development-local' : 'unavailable');
  const idempotencyHash = createHmac('sha256', config.rateLimitSecret).update(`${ip}:${idempotencyKey}`).digest('hex');
  const existing = await mysqlQuery<Array<RowDataPacket & { id: string; status: string }>>('SELECT id, status FROM product_submissions WHERE idempotency_hash = ? LIMIT 1', [idempotencyHash]);
  if (existing[0]) return existing[0];

  let website: string | null = null;
  if (websiteInput) {
    try { const parsed = new URL(websiteInput); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(); website = parsed.toString(); }
    catch { throw new SubmissionError('Enter a valid HTTP or HTTPS website.'); }
  }

  const logoValue = form.get('logo');
  const logo = logoValue instanceof File && logoValue.size ? logoValue : null;
  const screenshots = form.getAll('screenshots').filter((file): file is File => file instanceof File && file.size > 0);
  if (screenshots.length < 3 || screenshots.length > 5) throw new SubmissionError('Add between 3 and 5 product screenshots.');
  if (logo) await validateImage(logo, ['image/png', 'image/jpeg', 'image/webp']);
  for (const screenshot of screenshots) await validateImage(screenshot, ['image/png', 'image/jpeg', 'image/webp']);

  const submissionId = randomUUID();
  const files: string[] = [];
  try {
    const logoPath = logo ? await storeProductMedia(logo, `${submissionId}_logo.${extension(logo.type)}`) : null;
    if (logoPath) files.push(logoPath);
    const screenshotPaths: string[] = [];
    for (const [index, screenshot] of screenshots.entries()) {
      const path = await storeProductMedia(screenshot, `${submissionId}_screenshot-${index + 1}.${extension(screenshot.type)}`);
      files.push(path);
      screenshotPaths.push(path);
    }
    try {
      await mysqlQuery(
        'INSERT INTO product_submissions (id, idempotency_hash, owner_id, product_name, company_name, contact_email, tagline, website, category, description, logo_path, screenshot_paths, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'pending_review\')',
        [submissionId, idempotencyHash, userId, name, companyName, email, tagline, website, category, description, logoPath, JSON.stringify(screenshotPaths)],
      );
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        const duplicate = await mysqlQuery<Array<RowDataPacket & { id: string; status: string }>>('SELECT id, status FROM product_submissions WHERE idempotency_hash = ? LIMIT 1', [idempotencyHash]);
        if (duplicate[0]) { await removeProductMedia(files); return duplicate[0]; }
      }
      throw error;
    }
    return { id: submissionId, status: 'pending_review' };
  } catch (error) {
    await removeProductMedia(files);
    throw error;
  }
}

export const submissionLimits = { maxFileBytes, maxRequestBytes };
