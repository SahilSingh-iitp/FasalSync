import { query } from '../config/db.js';
export const Product = {
  async create(data) {
    const { rows } = await query(
      `INSERT INTO products(farmer_id,crop,description,quantity,unit,grade,location,price_per_unit,available_until)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [data.farmerId,data.crop,data.description || null,data.quantity,data.unit || 'kg',
       data.grade || 'standard',data.location,data.pricePerUnit,data.availableUntil || null]
    );
    return rows[0];
  },
  async list(filters = {}) {
    const { rows } = await query(
      `SELECT p.*, u.full_name AS farmer_name,
              COUNT(r.id)::int AS review_count, ROUND(AVG(r.rating), 1) AS average_rating
       FROM products p JOIN users u ON u.id=p.farmer_id
       LEFT JOIN purchase_order_items oi ON oi.product_id = p.id
       LEFT JOIN reviews r ON r.purchase_order_item_id = oi.id
       WHERE p.status='active' AND ($1::text IS NULL OR LOWER(p.crop)=LOWER($1))
       GROUP BY p.id, u.full_name
       ORDER BY p.created_at DESC LIMIT 100`, [filters.crop || null]
    );
    return rows;
  },
  async listForFarmer(farmerId) {
    const { rows } = await query(
      `SELECT * FROM products WHERE farmer_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [farmerId],
    );
    return rows;
  },
  async findActiveById(productId) {
    const { rows } = await query(
      `SELECT p.*, u.full_name AS farmer_name, u.location AS farmer_location,
              COUNT(r.id)::int AS review_count, ROUND(AVG(r.rating), 1) AS average_rating
       FROM products p
       JOIN users u ON u.id = p.farmer_id
       LEFT JOIN purchase_order_items oi ON oi.product_id = p.id
       LEFT JOIN reviews r ON r.purchase_order_item_id = oi.id
       WHERE p.id = $1 AND p.status = 'active'
       GROUP BY p.id, u.full_name, u.location`,
      [productId],
    );
    return rows[0] || null;
  },
  async update(id, farmerId, data) {
    const { rows } = await query(
      `UPDATE products SET crop=$1, description=$2, quantity=$3, unit=$4,
       grade=$5, location=$6, price_per_unit=$7, available_until=$8
       WHERE id=$9 AND farmer_id=$10 RETURNING *`,
      [data.crop, data.description || null, data.quantity, data.unit,
       data.grade, data.location, data.pricePerUnit, data.availableUntil || null,
       id, farmerId],
    );
    return rows[0] || null;
  },
  async setStatus(id, farmerId, status) {
    const { rows } = await query(
      `UPDATE products SET status=$1 WHERE id=$2 AND farmer_id=$3 RETURNING *`,
      [status, id, farmerId],
    );
    return rows[0] || null;
  }
};
