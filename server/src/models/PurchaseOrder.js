import { pool } from '../config/db.js';
import { availableQuantity, unreservedOfferJoins } from './Product.js';
import { enqueueNotification } from '../services/notification.service.js';

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export const PurchaseOrder = {
  async create({ buyerId, deliveryLocation, items, idempotencyKey, requestHash }) {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const loadExistingOrder = async (queryable) => {
        const result = await queryable.query(
          `SELECT id, buyer_id, delivery_location, status, total, created_at, request_hash
           FROM purchase_orders
           WHERE buyer_id = $1 AND idempotency_key = $2`,
          [buyerId, idempotencyKey],
        );
        const existing = result.rows[0];
        if (!existing) return null;
        if (existing.request_hash !== requestHash) {
          throw httpError(409, 'This checkout key was already used for a different cart');
        }
        const itemResult = await queryable.query(
          `SELECT * FROM purchase_order_items WHERE order_id = $1 ORDER BY created_at, id`,
          [existing.id],
        );
        const { request_hash: _requestHash, ...publicOrder } = existing;
        return { ...publicOrder, items: itemResult.rows, idempotentReplay: true };
      };

      const existingAtStart = await loadExistingOrder(client);
      if (existingAtStart) {
        await client.query('COMMIT');
        return existingAtStart;
      }

      const lines = [];
      let totalCents = 0;

      const orderedItems = [...items].sort((first, second) => first.productId.localeCompare(second.productId));
      for (const requested of orderedItems) {
        const result = await client.query(
          `SELECT p.*, ${availableQuantity} AS available_quantity
           FROM products p
           ${unreservedOfferJoins}
           WHERE p.id = $1
             AND (p.available_until IS NULL OR p.available_until >= CURRENT_DATE)
           FOR UPDATE OF p`,
          [requested.productId],
        );
        const product = result.rows[0];

        // A same-key request may have committed while this request waited on
        // the product row lock. Return that order before applying new stock.
        const existingAfterLock = await loadExistingOrder(client);
        if (existingAfterLock) {
          await client.query('COMMIT');
          return existingAfterLock;
        }

        if (!product) throw httpError(404, 'A product in your cart is no longer available');
        if (product.status !== 'active') throw httpError(409, `${product.crop} is no longer available`);
        if (Number(requested.quantity) > Number(product.available_quantity)) {
          throw httpError(409, `Only ${product.available_quantity} ${product.unit} of ${product.crop} remain`);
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
        `INSERT INTO purchase_orders
           (buyer_id, delivery_location, total, idempotency_key, request_hash)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, buyer_id, delivery_location, status, total, created_at`,
        [buyerId, deliveryLocation, (totalCents / 100).toFixed(2), idempotencyKey, requestHash],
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
          `INSERT INTO delivery_events(order_item_id, actor_id, status, note)
           VALUES ($1, $2, 'pending', 'Order placed; awaiting farmer confirmation')`,
          [itemResult.rows[0].id, buyerId],
        );
        await enqueueNotification(client, {
          eventKey: `order:${order.id}:item:${itemResult.rows[0].id}:placed:farmer`,
          recipientId: product.farmer_id,
          eventType: 'order_placed',
          aggregateType: 'purchase_order_item',
          aggregateId: itemResult.rows[0].id,
          title: 'New produce order',
          message: `A buyer ordered ${quantity} ${product.unit} of ${product.crop}.`,
          payload: { orderId: order.id, itemId: itemResult.rows[0].id },
        });

        await client.query(
          `UPDATE products
           SET quantity = quantity - $1,
               status = CASE WHEN quantity - $1 = 0 THEN 'sold_out' ELSE status END
           WHERE id = $2`,
          [quantity, product.id],
        );
      }

      await client.query('COMMIT');
      return { ...order, items: orderItems, idempotentReplay: false };
    } catch (error) {
      await client.query('ROLLBACK');
      if (error.code === '23505' && error.constraint === 'purchase_orders_buyer_idempotency_unique') {
        const result = await pool.query(
          `SELECT id, buyer_id, delivery_location, status, total, created_at, request_hash
           FROM purchase_orders WHERE buyer_id = $1 AND idempotency_key = $2`,
          [buyerId, idempotencyKey],
        );
        const existing = result.rows[0];
        if (existing) {
          if (existing.request_hash !== requestHash) {
            throw httpError(409, 'This checkout key was already used for a different cart');
          }
          const itemResult = await pool.query(
            `SELECT * FROM purchase_order_items WHERE order_id = $1 ORDER BY created_at, id`,
            [existing.id],
          );
          const { request_hash: _requestHash, ...publicOrder } = existing;
          return { ...publicOrder, items: itemResult.rows, idempotentReplay: true };
        }
      }
      throw error;
    } finally {
      client.release();
    }
  },

  async listForUser(userId, role) {
    const { rows } = await pool.query(
      `SELECT o.id, o.buyer_id, o.delivery_location, o.status,
              CASE WHEN $2 = 'buyer' THEN o.total ELSE COALESCE(
                SUM(i.quantity * i.price_per_unit) FILTER (WHERE i.farmer_id = $1), 0
              ) END AS total,
              o.created_at, buyer.full_name AS buyer_name,
              COALESCE(
                json_agg(json_build_object(
                  'id', i.id, 'product_id', i.product_id, 'farmer_id', i.farmer_id,
                  'crop', i.crop, 'quantity', i.quantity, 'unit', i.unit,
                  'price_per_unit', i.price_per_unit, 'status', i.status,
                  'delivery_status', i.delivery_status,
                  'delivery_history', COALESCE((
                    SELECT json_agg(json_build_object(
                      'id', e.id, 'status', e.status, 'note', e.note,
                      'created_at', e.created_at,
                      'actor_name', actor.full_name
                    ) ORDER BY e.created_at, e.id)
                    FROM delivery_events e
                    LEFT JOIN users actor ON actor.id = e.actor_id
                    WHERE e.order_item_id = i.id
                  ), '[]'::json),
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
        `UPDATE purchase_order_items
         SET status = $1::varchar,
             delivery_status = CASE WHEN $1::varchar = 'cancelled' THEN 'cancelled' ELSE delivery_status END
         WHERE id = $2 RETURNING *`,
        [status, itemId],
      );
      const updated = updatedResult.rows[0];

      if (status === 'cancelled') {
        await client.query(
          `INSERT INTO delivery_events(order_item_id, actor_id, status, note)
           VALUES ($1, $2, 'cancelled', 'Order cancelled before delivery began')`,
          [itemId, userId],
        );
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
      const recipientId = role === 'buyer' ? item.farmer_id : order.buyer_id;
      await enqueueNotification(client, {
        eventKey: `order:${item.order_id}:item:${itemId}:status:${status}`,
        recipientId,
        eventType: status === 'cancelled' ? 'order_cancelled' : `order_${status}`,
        aggregateType: 'purchase_order_item',
        aggregateId: itemId,
        title: status === 'cancelled' ? 'Order item cancelled' : `Order ${status}`,
        message: status === 'cancelled'
          ? `The buyer cancelled ${item.crop} from order ${item.order_id.slice(0, 8)}.`
          : `${item.crop} in order ${item.order_id.slice(0, 8)} was ${status}.`,
        payload: { orderId: item.order_id, itemId, status, orderStatus },
      });
      await client.query('COMMIT');
      return { ...updated, order_status: orderStatus };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async updateDeliveryStatus(itemId, userId, role, status, note = null) {
    if (role !== 'farmer') throw httpError(403, 'Only the listing farmer can update delivery progress');
    const nextStatus = {
      pending: 'preparing',
      preparing: 'ready_for_pickup',
      ready_for_pickup: 'in_transit',
      in_transit: 'delivered',
    };
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `SELECT i.*, o.buyer_id FROM purchase_order_items i
         JOIN purchase_orders o ON o.id = i.order_id
         WHERE i.id = $1 FOR UPDATE OF i, o`,
        [itemId],
      );
      const item = result.rows[0];
      if (!item) throw httpError(404, 'Order item not found');
      if (item.farmer_id !== userId) throw httpError(403, 'This order item belongs to another farmer');
      if (nextStatus[item.delivery_status] !== status) {
        throw httpError(409, `Delivery must move from ${item.delivery_status} to ${nextStatus[item.delivery_status] || 'no further state'}`);
      }
      if (item.status === 'placed' || item.status === 'cancelled') {
        throw httpError(409, 'Confirm the order before updating delivery');
      }
      const updatedResult = await client.query(
        `UPDATE purchase_order_items SET delivery_status = $1 WHERE id = $2 RETURNING *`,
        [status, itemId],
      );
      const eventResult = await client.query(
        `INSERT INTO delivery_events(order_item_id, actor_id, status, note)
         VALUES ($1,$2,$3,$4) RETURNING *`,
        [itemId, userId, status, note],
      );
      await enqueueNotification(client, {
        eventKey: `delivery:${itemId}:${status}`,
        recipientId: item.buyer_id,
        eventType: 'delivery_status',
        aggregateType: 'purchase_order_item',
        aggregateId: itemId,
        title: `Produce ${status.replaceAll('_', ' ')}`,
        message: `${item.crop} from order ${item.order_id.slice(0, 8)} is now ${status.replaceAll('_', ' ')}.`,
        payload: { orderId: item.order_id, itemId, status },
      });
      await client.query('COMMIT');
      return { ...updatedResult.rows[0], event: eventResult.rows[0] };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
};
