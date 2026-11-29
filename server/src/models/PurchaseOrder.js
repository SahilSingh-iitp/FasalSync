import { pool } from '../config/db.js';

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export const PurchaseOrder = {
  async create({ buyerId, deliveryLocation, items }) {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      const lines = [];
      let totalCents = 0;

      for (const requested of items) {
        const result = await client.query(
          'SELECT * FROM products WHERE id = $1 FOR UPDATE',
          [requested.productId],
        );
        const product = result.rows[0];

        if (!product) throw httpError(404, 'A product in your cart is no longer available');
        if (product.status !== 'active') throw httpError(409, `${product.crop} is no longer available`);
        if (Number(requested.quantity) > Number(product.quantity)) {
          throw httpError(409, `Only ${product.quantity} ${product.unit} of ${product.crop} remain`);
        }
        if (Number(product.price_per_unit).toFixed(2) !== Number(requested.pricePerUnit).toFixed(2)) {
          throw httpError(409, `The price for ${product.crop} has changed. Review your cart and try again`);
        }

        const priceCents = Math.round(Number(product.price_per_unit) * 100);
        const quantityHundredths = Math.round(Number(requested.quantity) * 100);
        const lineTotalCents = Math.round(priceCents * quantityHundredths / 100);
        totalCents += lineTotalCents;
        lines.push({ product, quantity: Number(requested.quantity) });
      }

      const orderResult = await client.query(
        `INSERT INTO purchase_orders (buyer_id, delivery_location, total)
         VALUES ($1, $2, $3) RETURNING *`,
        [buyerId, deliveryLocation, (totalCents / 100).toFixed(2)],
      );
      const order = orderResult.rows[0];
      const orderItems = [];

      for (const line of lines) {
        const { product, quantity } = line;
        const itemResult = await client.query(
          `INSERT INTO purchase_order_items
             (order_id, product_id, farmer_id, crop, quantity, unit, price_per_unit)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
          [order.id, product.id, product.farmer_id, product.crop, quantity, product.unit, product.price_per_unit],
        );
        orderItems.push(itemResult.rows[0]);

        await client.query(
          `UPDATE products
           SET quantity = quantity - $1,
               status = CASE WHEN quantity - $1 = 0 THEN 'sold_out' ELSE status END
           WHERE id = $2`,
          [quantity, product.id],
        );
      }

      await client.query('COMMIT');
      return { ...order, items: orderItems };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async listForUser(userId, role) {
    const { rows } = await pool.query(
      `SELECT o.*, buyer.full_name AS buyer_name,
              COALESCE(
                json_agg(json_build_object(
                  'id', i.id, 'product_id', i.product_id, 'farmer_id', i.farmer_id,
                  'crop', i.crop, 'quantity', i.quantity, 'unit', i.unit,
                  'price_per_unit', i.price_per_unit, 'status', i.status,
                  'review', (SELECT json_build_object(
                    'id', r.id, 'rating', r.rating, 'comment', r.comment,
                    'created_at', r.created_at
                  ) FROM reviews r
                    WHERE r.purchase_order_item_id = i.id AND r.reviewer_id = $1)
                )) FILTER (WHERE i.id IS NOT NULL AND ($2 = 'buyer' OR i.farmer_id = $1)),
                '[]'::json
              ) AS items
       FROM purchase_orders o
       JOIN users buyer ON buyer.id = o.buyer_id
       LEFT JOIN purchase_order_items i ON i.order_id = o.id
       WHERE ($2 = 'buyer' AND o.buyer_id = $1)
          OR ($2 = 'farmer' AND EXISTS (
            SELECT 1 FROM purchase_order_items mine
            WHERE mine.order_id = o.id AND mine.farmer_id = $1
          ))
       GROUP BY o.id, buyer.full_name
       ORDER BY o.created_at DESC
       LIMIT 100`,
      [userId, role],
    );
    return rows;
  },

  async updateItemStatus(itemId, userId, role, status) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        'SELECT * FROM purchase_order_items WHERE id = $1 FOR UPDATE',
        [itemId],
      );
      const item = result.rows[0];
      if (!item) throw httpError(404, 'Order item not found');
      const orderResult = await client.query(
        'SELECT buyer_id FROM purchase_orders WHERE id = $1 FOR UPDATE',
        [item.order_id],
      );
      const order = orderResult.rows[0];
      if (role === 'buyer' && order.buyer_id !== userId) {
        throw httpError(403, 'This order belongs to another buyer');
      }
      if (role === 'farmer' && item.farmer_id !== userId) {
        throw httpError(403, 'This order item belongs to another farmer');
      }
      const allowed = role === 'buyer'
        ? item.status === 'placed' && status === 'cancelled'
        : (item.status === 'placed' && status === 'confirmed') ||
          (item.status === 'confirmed' && status === 'completed');
      if (!allowed) throw httpError(409, 'Order item status has changed; refresh and try again');

      const updatedResult = await client.query(
        'UPDATE purchase_order_items SET status = $1 WHERE id = $2 RETURNING *',
        [status, itemId],
      );
      const updated = updatedResult.rows[0];

      if (status === 'cancelled') {
        await client.query(
          `UPDATE products
           SET quantity = quantity + $1,
               status = CASE WHEN status = 'sold_out' THEN 'active' ELSE status END
           WHERE id = $2`,
          [item.quantity, item.product_id],
        );
      }

      const summary = await client.query(
        `SELECT COUNT(*)::int AS total,
                BOOL_AND(status = 'cancelled') AS all_cancelled,
                BOOL_AND(status IN ('completed', 'cancelled')) AS all_terminal,
                BOOL_AND(status IN ('confirmed', 'completed', 'cancelled')) AS all_confirmed
         FROM purchase_order_items WHERE order_id = $1`,
        [item.order_id],
      );
      const state = summary.rows[0];
      const orderStatus = state.all_cancelled ? 'cancelled' : state.all_terminal ? 'completed' : state.all_confirmed ? 'confirmed' : 'placed';
      await client.query('UPDATE purchase_orders SET status = $1 WHERE id = $2', [orderStatus, item.order_id]);
      await client.query('COMMIT');
      return { ...updated, order_status: orderStatus };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
};
