import { z } from 'zod';
import { query, pool } from '../config/db.js';
import { DemandOrder } from '../models/DemandOrder.js';
import { FulfilmentOffer } from '../models/FulfilmentOffer.js';

const demandSchema = z.object({
  crop: z.string().min(1),
  requestedQuantity: z.coerce.number().positive(),
  unit: z.string().default('kg'),
  grade: z.string().default('standard'),
  deliveryLocation: z.string().min(1),
  maxPricePerUnit: z.coerce.number().nonnegative().optional(),
  requiredBy: z.string().optional(),
  allowPartial: z.boolean().default(true),
});

export async function createDemand(req, res, next) {
  try {
    const demand = await DemandOrder.create({
      ...demandSchema.parse(req.body),
      buyerId: req.user.sub,
    });

    res.status(201).json(demand);
  } catch (error) {
    next(error);
  }
}

export async function listDemands(req, res, next) {
  try {
    res.json(await DemandOrder.list());
  } catch (error) {
    next(error);
  }
}

export async function listMyDemands(req, res, next) {
  try {
    res.json(await DemandOrder.listForBuyer(req.user.sub));
  } catch (error) {
    next(error);
  }
}

export async function cancelDemand(req, res, next) {
  try {
    const result = await query(
      `UPDATE demand_orders
       SET status = 'cancelled'
       WHERE id = $1 AND buyer_id = $2
         AND status IN ('open', 'partially_fulfilled')
       RETURNING *`,
      [req.params.id, req.user.sub],
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        error: 'Open demand not found or it is no longer cancellable',
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

export async function createOffer(req, res, next) {
  try {
    const offerData = z
      .object({
        offeredQuantity: z.coerce.number().positive(),
        pricePerUnit: z.coerce.number().nonnegative(),
        productId: z.string().uuid().optional(),
        message: z.string().optional(),
      })
      .parse(req.body);

    const demandResult = await query(
      `SELECT * FROM demand_orders
       WHERE id = $1 AND status IN ('open', 'partially_fulfilled')`,
      [req.params.id],
    );
    const demand = demandResult.rows[0];

    if (!demand) {
      return res.status(404).json({ error: 'Open demand not found' });
    }

    if (demand.buyer_id === req.user.sub) {
      return res.status(403).json({ error: 'You cannot offer on your own demand' });
    }

    const remaining =
      Number(demand.requested_quantity) - Number(demand.accepted_quantity);

    if (offerData.offeredQuantity > remaining) {
      return res
        .status(400)
        .json({ error: 'Offer exceeds remaining requested quantity' });
    }

    if (!demand.allow_partial && offerData.offeredQuantity !== remaining) {
      return res
        .status(400)
        .json({ error: 'Partial fulfilment is disabled' });
    }

    const offer = await FulfilmentOffer.create({
      ...offerData,
      demandOrderId: demand.id,
      farmerId: req.user.sub,
    });

    res.status(201).json(offer);
  } catch (error) {
    next(error);
  }
}

export async function listOffers(req, res, next) {
  try {
    if (req.user.role !== 'buyer') {
      return res.status(403).json({ error: 'Buyer account required' });
    }

    const demandResult = await query(
      'SELECT buyer_id FROM demand_orders WHERE id = $1',
      [req.params.id],
    );
    const demand = demandResult.rows[0];

    if (!demand) {
      return res.status(404).json({ error: 'Demand not found' });
    }

    if (demand.buyer_id !== req.user.sub) {
      return res.status(403).json({ error: 'Not your demand request' });
    }

    const offers = await FulfilmentOffer.listForDemand(req.params.id);
    res.json(offers);
  } catch (error) {
    next(error);
  }
}

export async function acceptOffer(req, res, next) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const offerResult = await client.query(
      'SELECT * FROM fulfilment_offers WHERE id = $1 FOR UPDATE',
      [req.params.offerId],
    );
    const offer = offerResult.rows[0];

    if (!offer) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Offer not found' });
    }

    const demandResult = await client.query(
      'SELECT * FROM demand_orders WHERE id = $1 FOR UPDATE',
      [offer.demand_order_id],
    );
    const demand = demandResult.rows[0];

    if (!demand || demand.buyer_id !== req.user.sub) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Not your demand request' });
    }

    if (
      offer.status !== 'pending' ||
      !['open', 'partially_fulfilled'].includes(demand.status)
    ) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Offer or demand is no longer open' });
    }

    const remaining =
      Number(demand.requested_quantity) - Number(demand.accepted_quantity);
    const offeredQuantity = Number(offer.offered_quantity);

    if (offeredQuantity > remaining) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Insufficient remaining quantity' });
    }

    const acceptedQuantity =
      Number(demand.accepted_quantity) + offeredQuantity;
    const status =
      acceptedQuantity >= Number(demand.requested_quantity)
        ? 'fulfilled'
        : 'partially_fulfilled';

    await client.query(
      'UPDATE demand_orders SET accepted_quantity = $1, status = $2 WHERE id = $3',
      [acceptedQuantity, status, demand.id],
    );

    await client.query(
      "UPDATE fulfilment_offers SET status = 'accepted' WHERE id = $1",
      [offer.id],
    );

    const transactionResult = await client.query(
      `INSERT INTO transactions
         (demand_order_id, offer_id, buyer_id, farmer_id, quantity, price_per_unit)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        demand.id,
        offer.id,
        demand.buyer_id,
        offer.farmer_id,
        offeredQuantity,
        offer.price_per_unit,
      ],
    );

    await client.query('COMMIT');

    res.json({
      offer: { ...offer, status: 'accepted' },
      transaction: transactionResult.rows[0],
      demand: {
        ...demand,
        accepted_quantity: acceptedQuantity,
        status,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
}
