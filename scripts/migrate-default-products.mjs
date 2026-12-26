import nextEnv from '@next/env';
import mysql from 'mysql2/promise';
import { randomBytes, randomUUID, scrypt as scryptCallback } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { advertisements } from '../src/lib/ads.ts';
import './setup-mysql.mjs';

nextEnv.loadEnvConfig(process.cwd());
const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
if (!email || !password) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required for this one-time migration.');

const endpoint = new URL(process.env.MYSQL_URL || 'mysql://root@127.0.0.1:3306/bannersquare');
const scrypt = promisify(scryptCallback);
const salt = randomBytes(16);
const key = await scrypt(password, salt, 64);
const passwordHash = `${salt.toString('hex')}:${key.toString('hex')}`;
const pool = mysql.createPool({
  host: endpoint.hostname,
  port: Number(endpoint.port || 3306),
  user: decodeURIComponent(endpoint.username),
  password: decodeURIComponent(endpoint.password),
  database: decodeURIComponent(endpoint.pathname.replace(/^\//, '')),
  connectionLimit: 2,
  charset: 'utf8mb4',
  ssl: process.env.MYSQL_SSL_CA ? { ca: await readFile(process.env.MYSQL_SSL_CA, 'utf8') } : undefined,
});

const connection = await pool.getConnection();
try {
  await connection.beginTransaction();
  const [accounts] = await connection.execute('SELECT id FROM accounts WHERE email = ? LIMIT 1 FOR UPDATE', [email]);
  let ownerId = accounts[0]?.id;
  if (ownerId) {
    await connection.execute('UPDATE accounts SET password_hash = ? WHERE id = ?', [passwordHash, ownerId]);
  } else {
    ownerId = randomUUID();
    await connection.execute('INSERT INTO accounts (id, email, password_hash) VALUES (?, ?, ?)', [ownerId, email, passwordHash]);
  }

  for (const product of advertisements) {
    await connection.execute(
      `INSERT INTO products (id, name, company_name, tagline, initials, vote_count, theme, website, category, description, screenshot_paths, status, logo_path, launch_rank, launch_votes, launch_source, launch_snapshot_date, image_url, owner_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'Product Hunt launch', ?, JSON_ARRAY(), 'active', NULL, ?, ?, ?, '2026-12-23', ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), company_name = VALUES(company_name), tagline = VALUES(tagline), initials = VALUES(initials), theme = VALUES(theme), category = VALUES(category), description = VALUES(description), status = 'active', launch_rank = VALUES(launch_rank), launch_votes = VALUES(launch_votes), launch_source = VALUES(launch_source), launch_snapshot_date = VALUES(launch_snapshot_date), image_url = VALUES(image_url), owner_id = VALUES(owner_id)`,
      [product.id, product.companyName, product.companyName, product.tagline, product.initials, product.voteCount, product.theme, product.tagline, product.launchRank, product.launchVotes, product.launchSource, product.imageUrl ?? null, ownerId],
    );
  }
  await connection.commit();
  const placeholders = advertisements.map(() => '?').join(', ');
  const [counts] = await connection.execute(`SELECT COUNT(*) AS total, SUM(owner_id = ?) AS owned FROM products WHERE id IN (${placeholders})`, [ownerId, ...advertisements.map((product) => product.id)]);
  const result = counts[0];
  if (Number(result.total) !== advertisements.length || Number(result.owned) !== advertisements.length) throw new Error('Post-migration verification did not find all expected owned listings.');
  console.log(`Migrated ${Number(result.owned)} product listings to the account ${email}.`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
  await pool.end();
}
