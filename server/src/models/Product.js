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
      `SELECT p.*, u.full_name AS farmer_name FROM products p JOIN users u ON u.id=p.farmer_id
       WHERE p.status='active' AND ($1::text IS NULL OR LOWER(p.crop)=LOWER($1))
       ORDER BY p.created_at DESC LIMIT 100`, [filters.crop || null]
    );
    return rows;
  }
};
