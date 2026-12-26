import 'server-only';
import { readFileSync } from 'node:fs';
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';

type MysqlGlobal = typeof globalThis & { bannersquarePool?: Pool; bannersquareSchema?: Promise<void> };
const state = globalThis as MysqlGlobal;

const schema = [
  `CREATE TABLE IF NOT EXISTS accounts (
    id CHAR(36) NOT NULL PRIMARY KEY,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY accounts_email_unique (email)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY auth_sessions_user (user_id),
    KEY auth_sessions_expiry (expires_at),
    CONSTRAINT auth_sessions_account_fk FOREIGN KEY (user_id) REFERENCES accounts(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(80) NOT NULL PRIMARY KEY,
    name VARCHAR(48) NOT NULL,
    company_name VARCHAR(100) NOT NULL,
    tagline VARCHAR(255) NOT NULL,
    initials VARCHAR(8) NOT NULL,
    vote_count INT UNSIGNED NOT NULL DEFAULT 0,
    theme VARCHAR(40) NOT NULL,
    website VARCHAR(2048) NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'Other',
    description VARCHAR(1000) NOT NULL DEFAULT '',
    screenshot_paths JSON NULL,
    status ENUM('pending_review','active','rejected') NOT NULL DEFAULT 'active',
    logo_path VARCHAR(512) NULL,
    launch_rank INT UNSIGNED NOT NULL DEFAULT 999,
    launch_votes INT UNSIGNED NOT NULL DEFAULT 0,
    launch_source VARCHAR(80) NOT NULL DEFAULT 'Product Hunt',
    launch_snapshot_date DATE NULL,
    image_url VARCHAR(2048) NULL,
    owner_id CHAR(36) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY products_rank (status, vote_count, created_at, id),
    KEY products_owner (owner_id),
    CONSTRAINT products_owner_fk FOREIGN KEY (owner_id) REFERENCES accounts(id) ON DELETE SET NULL
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS product_votes (
    product_id VARCHAR(80) NOT NULL,
    user_id CHAR(36) NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (product_id, user_id),
    CONSTRAINT product_votes_product_fk FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT product_votes_account_fk FOREIGN KEY (user_id) REFERENCES accounts(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS product_submissions (
    id CHAR(36) NOT NULL PRIMARY KEY,
    idempotency_hash CHAR(64) NOT NULL,
    owner_id CHAR(36) NOT NULL,
    product_name VARCHAR(48) NOT NULL,
    company_name VARCHAR(36) NOT NULL,
    contact_email VARCHAR(254) NOT NULL,
    tagline VARCHAR(72) NOT NULL,
    website VARCHAR(2048) NULL,
    category VARCHAR(40) NOT NULL,
    description VARCHAR(240) NOT NULL,
    logo_path VARCHAR(512) NULL,
    screenshot_paths JSON NOT NULL,
    status ENUM('pending_review','active','rejected') NOT NULL DEFAULT 'pending_review',
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY submission_idempotency (idempotency_hash),
    KEY submission_review_queue (status, created_at),
    CONSTRAINT product_submissions_account_fk FOREIGN KEY (owner_id) REFERENCES accounts(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS submission_rate_limits (
    ip_hash CHAR(64) NOT NULL PRIMARY KEY,
    count INT UNSIGNED NOT NULL DEFAULT 0,
    window_started_at DATETIME(3) NOT NULL,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB`,
];

function getPool() {
  if (!state.bannersquarePool) {
    const uri = process.env.MYSQL_URL || 'mysql://root@127.0.0.1:3306/bannersquare';
    const endpoint = new URL(uri);
    state.bannersquarePool = mysql.createPool({
      host: endpoint.hostname,
      port: Number(endpoint.port || 3306),
      user: decodeURIComponent(endpoint.username),
      password: decodeURIComponent(endpoint.password),
      database: decodeURIComponent(endpoint.pathname.replace(/^\//, '')),
      connectionLimit: 20,
      waitForConnections: true,
      queueLimit: 0,
      enableKeepAlive: true,
      connectTimeout: 5000,
      ssl: process.env.MYSQL_SSL_CA ? { ca: readFileSync(process.env.MYSQL_SSL_CA, 'utf8') } : undefined,
      dateStrings: true,
      charset: 'utf8mb4',
    });
  }
  return state.bannersquarePool;
}

export async function getMysqlPool() {
  const pool = getPool();
  state.bannersquareSchema ??= (async () => {
    for (const statement of schema) await pool.query(statement);
    const [columns] = await pool.query<Array<RowDataPacket & { count: number }>>(
      'SELECT COUNT(*) AS count FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = \'products\' AND COLUMN_NAME = \'owner_id\'',
    );
    if (Number(columns[0]?.count ?? 0) === 0) await pool.query('ALTER TABLE products ADD COLUMN owner_id CHAR(36) NULL');
    const [indexes] = await pool.query<Array<RowDataPacket & { count: number }>>(
      'SELECT COUNT(*) AS count FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = \'products\' AND INDEX_NAME = \'products_owner\'',
    );
    if (Number(indexes[0]?.count ?? 0) === 0) await pool.query('CREATE INDEX products_owner ON products (owner_id)');
    const [constraints] = await pool.query<Array<RowDataPacket & { count: number }>>(
      'SELECT COUNT(*) AS count FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = \'products\' AND CONSTRAINT_NAME = \'products_owner_fk\'',
    );
    if (Number(constraints[0]?.count ?? 0) === 0) await pool.query('ALTER TABLE products ADD CONSTRAINT products_owner_fk FOREIGN KEY (owner_id) REFERENCES accounts(id) ON DELETE SET NULL');
  })().catch((error: unknown) => {
    state.bannersquareSchema = undefined;
    throw error;
  });
  await state.bannersquareSchema;
  return pool;
}

export async function mysqlQuery<T extends RowDataPacket[]>(sql: string, values: unknown[] = []) {
  const pool = await getMysqlPool();
  const [rows] = await pool.execute<T>(sql, values as never[]);
  return rows;
}

export async function mysqlExecute(sql: string, values: unknown[] = []) {
  const pool = await getMysqlPool();
  const [result] = await pool.execute<ResultSetHeader>(sql, values as never[]);
  return result;
}

export async function checkMysqlConnection() {
  await mysqlQuery<RowDataPacket[]>('SELECT 1 AS ok');
}
