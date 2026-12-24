import 'server-only';
import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { type RowDataPacket } from 'mysql2/promise';
import { mysqlQuery } from './mysql';

const scrypt = promisify(scryptCallback);
const sessionLifetimeSeconds = 60 * 60 * 24 * 14;
type AccountRow = RowDataPacket & { id: string; email: string; password_hash: string | null };

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64) as Buffer;
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

async function verifyPassword(password: string, stored: string) {
  const [saltHex, keyHex] = stored.split(':');
  if (!saltHex || !keyHex || !/^[a-f0-9]{32}$/.test(saltHex) || !/^[a-f0-9]{128}$/.test(keyHex)) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length) as Buffer;
  return timingSafeEqual(expected, actual);
}

async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  await mysqlQuery('INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? SECOND))', [tokenHash, userId, sessionLifetimeSeconds]);
  return { access_token: token, expires_in: sessionLifetimeSeconds };
}

export async function registerAccount(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const id = randomUUID();
  try {
    await mysqlQuery('INSERT INTO accounts (id, email, password_hash) VALUES (?, ?, ?)', [id, normalizedEmail, passwordHash]);
  } catch (error) {
    if ((error as { code?: string }).code === 'ER_DUP_ENTRY') throw new Error('An account with this email already exists. Try signing in.');
    throw error;
  }
  return { ...(await createSession(id)), user: { id, email: normalizedEmail } };
}

export async function loginAccount(email: string, password: string) {
  const rows = await mysqlQuery<AccountRow[]>('SELECT id, email, password_hash FROM accounts WHERE email = ? LIMIT 1', [email.trim().toLowerCase()]);
  const account = rows[0];
  if (!account?.password_hash || !(await verifyPassword(password, account.password_hash))) throw new Error('Email or password is incorrect.');
  return { ...(await createSession(account.id)), user: { id: account.id, email: account.email } };
}

export async function createGoogleSession(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const id = randomUUID();
  await mysqlQuery('INSERT INTO accounts (id, email, password_hash) VALUES (?, ?, NULL) ON DUPLICATE KEY UPDATE email = VALUES(email)', [id, normalizedEmail]);
  const rows = await mysqlQuery<Array<import('mysql2/promise').RowDataPacket & { id: string }>>('SELECT id FROM accounts WHERE email = ? LIMIT 1', [normalizedEmail]);
  if (!rows[0]) throw new Error('Google sign-in could not create an account.');
  return { ...(await createSession(rows[0].id)), user: { id: rows[0].id, email: normalizedEmail } };
}

function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('Google sign-in is not configured.');
  return { clientId, clientSecret };
}

export function createGoogleAuthorizationUrl(callbackUrl: string, challenge: string, state: string) {
  const { clientId } = googleConfig();
  const authorize = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorize.searchParams.set('client_id', clientId);
  authorize.searchParams.set('redirect_uri', callbackUrl);
  authorize.searchParams.set('response_type', 'code');
  authorize.searchParams.set('scope', 'openid email profile');
  authorize.searchParams.set('code_challenge', challenge);
  authorize.searchParams.set('code_challenge_method', 'S256');
  authorize.searchParams.set('state', state);
  authorize.searchParams.set('prompt', 'select_account');
  return authorize;
}

export async function exchangeGoogleCode(code: string, verifier: string, callbackUrl: string) {
  const { clientId, clientSecret } = googleConfig();
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: callbackUrl }),
    cache: 'no-store', signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error('Google sign-in could not be completed. Please try again.');
  const token = await response.json() as { access_token?: string };
  if (!token.access_token) throw new Error('Google sign-in could not be completed. Please try again.');
  const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { authorization: `Bearer ${token.access_token}` }, cache: 'no-store', signal: AbortSignal.timeout(8_000),
  });
  if (!profileResponse.ok) throw new Error('Google sign-in could not be completed. Please try again.');
  const profile = await profileResponse.json() as { email?: string; email_verified?: boolean };
  if (!profile.email || profile.email_verified !== true) throw new Error('Google did not provide a verified email address.');
  return createGoogleSession(profile.email);
}

export async function accountIdForSession(token: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return null;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const rows = await mysqlQuery<Array<RowDataPacket & { session_user_id: string }>>(
    'SELECT accounts.id, accounts.email, accounts.password_hash, auth_sessions.user_id AS session_user_id FROM auth_sessions INNER JOIN accounts ON accounts.id = auth_sessions.user_id WHERE auth_sessions.token_hash = ? AND auth_sessions.expires_at > UTC_TIMESTAMP(3) LIMIT 1',
    [tokenHash],
  );
  return rows[0]?.session_user_id ?? null;
}

export async function getAccountForSession(token: string) {
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return null;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const rows = await mysqlQuery<Array<RowDataPacket & { id: string; email: string }>>(
    'SELECT accounts.id, accounts.email FROM auth_sessions INNER JOIN accounts ON accounts.id = auth_sessions.user_id WHERE auth_sessions.token_hash = ? AND auth_sessions.expires_at > UTC_TIMESTAMP(3) LIMIT 1', [tokenHash],
  );
  return rows[0] ? { id: rows[0].id, email: rows[0].email } : null;
}

export async function revokeSession(token: string) {
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  await mysqlQuery('DELETE FROM auth_sessions WHERE token_hash = ?', [tokenHash]);
}
