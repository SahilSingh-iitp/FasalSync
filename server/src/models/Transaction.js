import { query } from '../config/db.js';
export const Transaction = {
  async listForUser(userId) {
    const { rows } = await query(
      `SELECT t.*, d.crop, d.unit, d.grade, d.delivery_location,
              buyer.full_name AS buyer_name, farmer.full_name AS farmer_name
       FROM transactions t
       JOIN demand_orders d ON d.id = t.demand_order_id
       JOIN users buyer ON buyer.id = t.buyer_id
       JOIN users farmer ON farmer.id = t.farmer_id
       WHERE t.buyer_id = $1 OR t.farmer_id = $1
       ORDER BY t.created_at DESC
       LIMIT 100`,
      [userId]
    );
    return rows;
  }
};
