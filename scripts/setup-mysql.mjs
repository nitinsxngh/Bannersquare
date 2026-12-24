import nextEnv from '@next/env';
import mysql from 'mysql2/promise';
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
};
const connection = await mysql.createConnection(connectionOptions);
try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await connection.changeUser({ database });
  const statements = (await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8')).split(';').map((statement) => statement.trim()).filter(Boolean);
  for (const statement of statements) await connection.query(statement);
  console.log(`BannerSquare MySQL schema is ready (${database}).`);
} finally {
  await connection.end();
}
