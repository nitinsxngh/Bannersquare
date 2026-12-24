import 'server-only';
import { type RowDataPacket } from 'mysql2/promise';
import { getMysqlPool } from './mysql';

type VoteCountRow = RowDataPacket & { vote_count: number };
type VotedProductRow = RowDataPacket & { product_id: string };

export class VoteError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export async function listVotedProductIds(userId: string, productIds: string[]) {
  const uniqueIds = [...new Set(productIds)].filter((id) => /^[a-z0-9-]{1,80}$/.test(id));
  if (uniqueIds.length === 0) return [];

  const placeholders = uniqueIds.map(() => '?').join(', ');
  const pool = await getMysqlPool();
  const [rows] = await pool.execute<VotedProductRow[]>(
    `SELECT product_id FROM product_votes WHERE user_id = ? AND product_id IN (${placeholders})`,
    [userId, ...uniqueIds],
  );
  return rows.map((row) => row.product_id);
}

export async function castProductVote(productId: string, userId: string) {
  const pool = await getMysqlPool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [products] = await connection.execute<VoteCountRow[]>(
      'SELECT vote_count FROM products WHERE id = ? AND status = \'active\' FOR UPDATE', [productId],
    );
    if (!products[0]) throw new VoteError('This product is not available to vote for.', 404);
    try {
      await connection.execute('INSERT INTO product_votes (product_id, user_id) VALUES (?, ?)', [productId, userId]);
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        await connection.rollback();
        return { voteCount: Number(products[0].vote_count), alreadyVoted: true };
      }
      throw error;
    }
    await connection.execute('UPDATE products SET vote_count = vote_count + 1 WHERE id = ?', [productId]);
    await connection.commit();
    return { voteCount: Number(products[0].vote_count) + 1, alreadyVoted: false };
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
}
