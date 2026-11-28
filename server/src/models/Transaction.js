import { query } from '../config/db.js';
export const Transaction = {
  async listForUser(userId) {
    const { rows } = await query(
      'SELECT * FROM transactions WHERE buyer_id=$1 OR farmer_id=$1 ORDER BY created_at DESC LIMIT 100',
      [userId]
    );
    return rows;
  }
};
