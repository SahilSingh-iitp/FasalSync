import { query } from '../config/db.js';
export const Review = {
  async create({ transactionId, reviewerId, revieweeId, rating, comment }) {
    const { rows } = await query(
      `INSERT INTO reviews(transaction_id,reviewer_id,reviewee_id,rating,comment)
       VALUES($1,$2,$3,$4,$5) RETURNING *`,
      [transactionId,reviewerId,revieweeId,rating,comment || null]
    );
    return rows[0];
  }
};
