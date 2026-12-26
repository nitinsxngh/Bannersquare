import nextEnv from '@next/env';
import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

nextEnv.loadEnvConfig(process.cwd());
const endpoint = new URL(process.env.MYSQL_URL || 'mysql://root@127.0.0.1:3306/bannersquare');
const database = decodeURIComponent(endpoint.pathname.replace(/^\//, ''));
if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('MYSQL_URL must use a simple database name.');
const connectionOptions = {
  host: endpoint.hostname,
  port: Number(endpoint.port || 3306),
  user: decodeURIComponent(endpoint.username),
  password: decodeURIComponent(endpoint.password),
  charset: 'utf8mb4',
  ssl: process.env.MYSQL_SSL_CA ? { ca: readFileSync(process.env.MYSQL_SSL_CA, 'utf8') } : undefined,
};
const connection = await mysql.createConnection(connectionOptions);
try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await connection.changeUser({ database });
  const statements = (await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8')).split(';').map((statement) => statement.trim()).filter(Boolean);
  for (const statement of statements) await connection.query(statement);
  const [ownerColumns] = await connection.query("SELECT COUNT(*) AS count FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'products' AND COLUMN_NAME = 'owner_id'", [database]);
  if (Number(ownerColumns[0].count) === 0) await connection.query('ALTER TABLE products ADD COLUMN owner_id CHAR(36) NULL');
  const [ownerIndexes] = await connection.query("SELECT COUNT(*) AS count FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'products' AND INDEX_NAME = 'products_owner'", [database]);
  if (Number(ownerIndexes[0].count) === 0) await connection.query('CREATE INDEX products_owner ON products (owner_id)');
  const [ownerConstraints] = await connection.query("SELECT COUNT(*) AS count FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = ? AND TABLE_NAME = 'products' AND CONSTRAINT_NAME = 'products_owner_fk'", [database]);
  if (Number(ownerConstraints[0].count) === 0) await connection.query('ALTER TABLE products ADD CONSTRAINT products_owner_fk FOREIGN KEY (owner_id) REFERENCES accounts(id) ON DELETE SET NULL');
  console.log(`BannerSquare MySQL schema is ready (${database}).`);
} finally {
  await connection.end();
}
