import { query } from '../config/db.js';
export const FulfilmentOffer = {
  async create(o) {
    const { rows } = await query(
      `INSERT INTO fulfilment_offers(demand_order_id,farmer_id,product_id,offered_quantity,price_per_unit,message)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [o.demandOrderId,o.farmerId,o.productId || null,o.offeredQuantity,o.pricePerUnit,o.message || null]
    );
    return rows[0];
  },
  async listForDemand(id) {
    const { rows } = await query('SELECT * FROM fulfilment_offers WHERE demand_order_id=$1 ORDER BY created_at', [id]);
    return rows;
  }
};
