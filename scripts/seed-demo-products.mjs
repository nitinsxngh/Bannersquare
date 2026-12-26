import nextEnv from '@next/env';
import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import { advertisements } from '../src/lib/ads.ts';
import './setup-mysql.mjs';

nextEnv.loadEnvConfig(process.cwd());
const endpoint = new URL(process.env.MYSQL_URL || 'mysql://root@127.0.0.1:3306/bannersquare');
const pool = mysql.createPool({
  host: endpoint.hostname,
  port: Number(endpoint.port || 3306),
  user: decodeURIComponent(endpoint.username),
  password: decodeURIComponent(endpoint.password),
  database: decodeURIComponent(endpoint.pathname.replace(/^\//, '')),
  connectionLimit: 3,
  charset: 'utf8mb4',
  ssl: process.env.MYSQL_SSL_CA ? { ca: readFileSync(process.env.MYSQL_SSL_CA, 'utf8') } : undefined,
});

try {
  for (const product of advertisements) {
    await pool.execute(
      `INSERT INTO products (id, name, company_name, tagline, initials, vote_count, theme, website, category, description, screenshot_paths, status, logo_path, launch_rank, launch_votes, launch_source, launch_snapshot_date, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'Product Hunt launch', ?, JSON_ARRAY(), 'active', NULL, ?, ?, ?, NULL, ?)
       ON DUPLICATE KEY UPDATE id = VALUES(id)`,
      [product.id, product.companyName, product.companyName, product.tagline, product.initials, product.voteCount, product.theme, product.tagline, product.launchRank, product.launchVotes, product.launchSource, product.imageUrl ?? null],
    );
  }
  console.log(`Seeded ${advertisements.length} BannerSquare products into MySQL.`);
} finally {
  await pool.end();
}
