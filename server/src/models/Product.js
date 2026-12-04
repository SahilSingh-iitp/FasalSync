import { query } from '../config/db.js';

export const unreservedOfferJoins = `
  LEFT JOIN LATERAL (
    SELECT COALESCE(SUM(CASE
      WHEN LOWER(TRIM(d.unit)) IN ('kg', 'kilogram', 'kilograms')
        AND LOWER(TRIM(p.unit)) IN ('kg', 'kilogram', 'kilograms') THEN fo.offered_quantity
      WHEN LOWER(TRIM(d.unit)) IN ('quintal', 'quintals')
        AND LOWER(TRIM(p.unit)) IN ('quintal', 'quintals') THEN fo.offered_quantity
      WHEN LOWER(TRIM(d.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons')
        AND LOWER(TRIM(p.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons') THEN fo.offered_quantity
      WHEN LOWER(TRIM(d.unit)) = LOWER(TRIM(p.unit)) THEN fo.offered_quantity
      WHEN LOWER(TRIM(d.unit)) IN ('kg', 'kilogram', 'kilograms')
        AND LOWER(TRIM(p.unit)) IN ('quintal', 'quintals') THEN fo.offered_quantity / 100
      WHEN LOWER(TRIM(d.unit)) IN ('kg', 'kilogram', 'kilograms')
        AND LOWER(TRIM(p.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons') THEN fo.offered_quantity / 1000
      WHEN LOWER(TRIM(d.unit)) IN ('quintal', 'quintals')
        AND LOWER(TRIM(p.unit)) IN ('kg', 'kilogram', 'kilograms') THEN fo.offered_quantity * 100
      WHEN LOWER(TRIM(d.unit)) IN ('quintal', 'quintals')
        AND LOWER(TRIM(p.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons') THEN fo.offered_quantity / 10
      WHEN LOWER(TRIM(d.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons')
        AND LOWER(TRIM(p.unit)) IN ('kg', 'kilogram', 'kilograms') THEN fo.offered_quantity * 1000
      WHEN LOWER(TRIM(d.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons')
        AND LOWER(TRIM(p.unit)) IN ('quintal', 'quintals') THEN fo.offered_quantity * 10
      ELSE p.quantity
    END), 0) AS reserved_quantity
    FROM fulfilment_offers fo
    JOIN demand_orders d ON d.id = fo.demand_order_id
    JOIN transactions t ON t.offer_id = fo.id
    WHERE fo.product_id = p.id AND fo.status = 'accepted'
      AND fo.inventory_reserved_at IS NULL
      AND t.status IN ('confirmed', 'completed')
  ) legacy_linked ON TRUE
  LEFT JOIN LATERAL (
    SELECT COALESCE(SUM(CASE
      WHEN LOWER(TRIM(d.unit)) IN ('kg', 'kilogram', 'kilograms')
        AND LOWER(TRIM(p.unit)) IN ('kg', 'kilogram', 'kilograms') THEN fo.offered_quantity
      WHEN LOWER(TRIM(d.unit)) IN ('quintal', 'quintals')
        AND LOWER(TRIM(p.unit)) IN ('quintal', 'quintals') THEN fo.offered_quantity
      WHEN LOWER(TRIM(d.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons')
        AND LOWER(TRIM(p.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons') THEN fo.offered_quantity
      WHEN LOWER(TRIM(d.unit)) = LOWER(TRIM(p.unit)) THEN fo.offered_quantity
      WHEN LOWER(TRIM(d.unit)) IN ('kg', 'kilogram', 'kilograms')
        AND LOWER(TRIM(p.unit)) IN ('quintal', 'quintals') THEN fo.offered_quantity / 100
      WHEN LOWER(TRIM(d.unit)) IN ('kg', 'kilogram', 'kilograms')
        AND LOWER(TRIM(p.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons') THEN fo.offered_quantity / 1000
      WHEN LOWER(TRIM(d.unit)) IN ('quintal', 'quintals')
        AND LOWER(TRIM(p.unit)) IN ('kg', 'kilogram', 'kilograms') THEN fo.offered_quantity * 100
      WHEN LOWER(TRIM(d.unit)) IN ('quintal', 'quintals')
        AND LOWER(TRIM(p.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons') THEN fo.offered_quantity / 10
      WHEN LOWER(TRIM(d.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons')
        AND LOWER(TRIM(p.unit)) IN ('kg', 'kilogram', 'kilograms') THEN fo.offered_quantity * 1000
      WHEN LOWER(TRIM(d.unit)) IN ('tonne', 'tonnes', 'metric ton', 'metric tons')
        AND LOWER(TRIM(p.unit)) IN ('quintal', 'quintals') THEN fo.offered_quantity * 10
      ELSE p.quantity
    END), 0) AS reserved_quantity
    FROM fulfilment_offers fo
    JOIN demand_orders d ON d.id = fo.demand_order_id
    JOIN transactions t ON t.offer_id = fo.id
    WHERE fo.farmer_id = p.farmer_id AND fo.product_id IS NULL
      AND fo.status = 'accepted' AND fo.inventory_reserved_at IS NULL
      AND t.status IN ('confirmed', 'completed')
  ) legacy_unlinked ON TRUE
`;

export const availableQuantity = `GREATEST(p.quantity - COALESCE(legacy_linked.reserved_quantity, 0)
  - COALESCE(legacy_unlinked.reserved_quantity, 0), 0)`;

export const Product = {
  async create(data) {
    const { rows } = await query(
      `INSERT INTO products(farmer_id,crop,description,quantity,unit,grade,location,price_per_unit,available_until,image_url)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [data.farmerId,data.crop,data.description || null,data.quantity,data.unit || 'kg',
       data.grade || 'standard',data.location,data.pricePerUnit,data.availableUntil || null,data.imageUrl || null]
    );
    return rows[0];
  },
  async list(filters = {}) {
    const { rows } = await query(
      `SELECT p.*, u.full_name AS farmer_name,
              ${availableQuantity} AS available_quantity,
              COUNT(r.id)::int AS review_count, ROUND(AVG(r.rating), 1) AS average_rating
       FROM products p JOIN users u ON u.id=p.farmer_id
       ${unreservedOfferJoins}
       LEFT JOIN purchase_order_items oi ON oi.product_id = p.id
       LEFT JOIN reviews r ON r.purchase_order_item_id = oi.id
       WHERE p.status='active' AND p.quantity > 0
         AND (p.available_until IS NULL OR p.available_until >= CURRENT_DATE)
         AND ${availableQuantity} > 0
         AND ($1::text IS NULL OR LOWER(p.crop)=LOWER($1))
       GROUP BY p.id, u.full_name, legacy_linked.reserved_quantity, legacy_unlinked.reserved_quantity
       ORDER BY p.created_at DESC LIMIT 100`, [filters.crop || null]
    );
    return rows;
  },
  async listForFarmer(farmerId) {
    const { rows } = await query(
      `SELECT p.*, ${availableQuantity} AS available_quantity
       FROM products p
       ${unreservedOfferJoins}
       WHERE p.farmer_id = $1
       ORDER BY p.created_at DESC LIMIT 100`,
      [farmerId],
    );
    return rows;
  },
  async listAvailableForFarmer(farmerId) {
    const { rows } = await query(
      `SELECT p.*, ${availableQuantity} AS available_quantity
       FROM products p
       ${unreservedOfferJoins}
       WHERE p.farmer_id = $1
       ORDER BY p.created_at DESC LIMIT 100`,
      [farmerId],
    );
    return rows;
  },
  async findAvailableForOffer(productId, farmerId) {
    const { rows } = await query(
      `SELECT p.*, ${availableQuantity} AS available_quantity
       FROM products p
       ${unreservedOfferJoins}
       WHERE p.id = $1 AND p.farmer_id = $2 AND p.status = 'active'
         AND p.quantity > 0
         AND (p.available_until IS NULL OR p.available_until >= CURRENT_DATE)
         AND ${availableQuantity} > 0`,
      [productId, farmerId],
    );
    return rows[0] || null;
  },
  async findActiveById(productId) {
    const { rows } = await query(
      `SELECT p.*, u.full_name AS farmer_name, u.location AS farmer_location,
              ${availableQuantity} AS available_quantity,
              COUNT(r.id)::int AS review_count, ROUND(AVG(r.rating), 1) AS average_rating
       FROM products p
       JOIN users u ON u.id = p.farmer_id
       ${unreservedOfferJoins}
       LEFT JOIN purchase_order_items oi ON oi.product_id = p.id
       LEFT JOIN reviews r ON r.purchase_order_item_id = oi.id
       WHERE p.id = $1 AND p.status = 'active' AND p.quantity > 0
         AND (p.available_until IS NULL OR p.available_until >= CURRENT_DATE)
         AND ${availableQuantity} > 0
       GROUP BY p.id, u.full_name, u.location,
                legacy_linked.reserved_quantity, legacy_unlinked.reserved_quantity`,
      [productId],
    );
    return rows[0] || null;
  },
  async update(id, farmerId, data) {
    const { rows } = await query(
      `UPDATE products SET crop=$1, description=$2, quantity=$3, unit=$4,
       grade=$5, location=$6, price_per_unit=$7, available_until=$8, image_url=$9
       WHERE id=$10 AND farmer_id=$11 RETURNING *`,
      [data.crop, data.description || null, data.quantity, data.unit,
       data.grade, data.location, data.pricePerUnit, data.availableUntil || null,
       data.imageUrl || null, id, farmerId],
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
