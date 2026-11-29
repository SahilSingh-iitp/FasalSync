import { query } from '../config/db.js';
export const Review = {
  async create({ transactionId, reviewerId, revieweeId, rating, comment }) {
    const { rows } = await query(
      `INSERT INTO reviews(transaction_id,reviewer_id,reviewee_id,rating,comment)
       VALUES($1,$2,$3,$4,$5) RETURNING *`,
      [transactionId,reviewerId,revieweeId,rating,comment || null]
    );
    return rows[0];
  },
  async createForPurchaseItem({ itemId, reviewerId, rating, comment }) {
    const target = await query(
      `SELECT i.farmer_id, i.status, o.buyer_id
       FROM purchase_order_items i
       JOIN purchase_orders o ON o.id = i.order_id
       WHERE i.id = $1`,
      [itemId],
    );
    const item = target.rows[0];
    if (!item) {
      const error = new Error('Order item not found');
      error.status = 404;
      throw error;
    }
    if (item.buyer_id !== reviewerId) {
      const error = new Error('You can only review items from your own orders');
      error.status = 403;
      throw error;
    }
    if (item.status !== 'completed') {
      const error = new Error('You can review an item after it is completed');
      error.status = 409;
      throw error;
    }

    try {
      const { rows } = await query(
        `INSERT INTO reviews
           (purchase_order_item_id, reviewer_id, reviewee_id, rating, comment)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [itemId, reviewerId, item.farmer_id, rating, comment || null],
      );
      return rows[0];
    } catch (error) {
      if (error.code === '23505') {
        const conflict = new Error('You have already reviewed this item');
        conflict.status = 409;
        throw conflict;
      }
      throw error;
    }
  }
};
