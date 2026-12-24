import 'server-only';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { mysqlQuery } from './mysql';

const uploadDirectory = () => process.env.BANNERSQUARE_UPLOAD_DIR || join(process.cwd(), '.data', 'uploads');

export async function storeProductMedia(file: File, filename: string) {
  if (!/^[a-f0-9-]{36}_[a-z0-9-]+\.(?:jpg|png|webp)$/.test(filename)) throw new Error('Invalid media filename.');
  const directory = uploadDirectory();
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(join(/*turbopackIgnore: true*/ directory, filename), Buffer.from(await file.arrayBuffer()), { flag: 'wx', mode: 0o600 });
  return filename;
}

export async function removeProductMedia(filenames: string[]) {
  const directory = uploadDirectory();
  await Promise.all(filenames.map((filename) => unlink(join(/*turbopackIgnore: true*/ directory, filename)).catch(() => undefined)));
}

export async function getActiveProductMedia(filename: string) {
  if (!/^[a-f0-9-]{36}_[a-z0-9-]+\.(?:jpg|png|webp)$/.test(filename)) return null;
  const rows = await mysqlQuery<Array<import('mysql2/promise').RowDataPacket & { id: string }>>(
    "SELECT id FROM products WHERE status = 'active' AND (logo_path = ? OR JSON_CONTAINS(screenshot_paths, JSON_QUOTE(?))) LIMIT 1",
    [filename, filename],
  );
  if (!rows.length) return null;
  try { return await readFile(join(/*turbopackIgnore: true*/ uploadDirectory(), filename)); }
  catch { return null; }
}
