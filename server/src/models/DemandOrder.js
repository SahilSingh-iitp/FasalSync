
import { query } from '../config/db.js';

export const DemandOrder = {
  async create(d) {
    const { rows } = await query(
      `INSERT INTO demand_orders(
        buyer_id, crop, requested_quantity, unit, grade,
        delivery_location, max_price_per_unit, required_by, allow_partial
      )
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *`,
      [
        d.buyerId,
        d.crop,
        d.requestedQuantity,
        d.unit || 'kg',
        d.grade || 'standard',
        d.deliveryLocation,
        d.maxPricePerUnit ?? null,
        d.requiredBy || null,
        d.allowPartial ?? true
      ]
    );

    return rows[0];
  },

  async list() {
    const { rows } = await query(
      `SELECT d.*, u.full_name AS buyer_name
       FROM demand_orders d
       JOIN users u ON u.id = d.buyer_id
       WHERE d.status IN ('open', 'partially_fulfilled')
       ORDER BY d.created_at DESC
       LIMIT 100`
    );

    return rows;
  },

  async listForBuyer(buyerId) {
    const { rows } = await query(
      `SELECT *
       FROM demand_orders
       WHERE buyer_id = $1
       ORDER BY created_at DESC`,
      [buyerId]
    );

    return rows;
  }
};
