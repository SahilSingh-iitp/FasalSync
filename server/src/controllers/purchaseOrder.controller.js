import { createHash } from 'node:crypto';
import { z } from 'zod';
import { PurchaseOrder } from '../models/PurchaseOrder.js';

const checkoutQuantity = z.coerce.number()
  .finite()
  .positive()
  .max(1_000_000_000)
  .refine((value) => Math.abs(value - Math.round(value * 100) / 100) < 1e-9, {
    message: 'Quantity must have no more than two decimal places',
  });

const checkoutSchema = z.object({
  deliveryLocation: z.string().trim().min(3).max(220),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: checkoutQuantity,
    pricePerUnit: z.coerce.number().finite().nonnegative(),
  })).min(1).max(50),
}).superRefine((data, context) => {
  const productIds = data.items.map((item) => item.productId);
  if (new Set(productIds).size !== productIds.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Cart contains duplicate products' });
  }
});

export async function createPurchaseOrder(req, res, next) {
  try {
    const data = checkoutSchema.parse(req.body);
    const idempotencyKey = z.string().uuid().parse(req.get('Idempotency-Key'));
    const canonicalPayload = {
      deliveryLocation: data.deliveryLocation,
      items: [...data.items]
        .sort((first, second) => first.productId.localeCompare(second.productId))
        .map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          pricePerUnit: item.pricePerUnit,
        })),
    };
    const requestHash = createHash('sha256')
      .update(JSON.stringify(canonicalPayload))
      .digest('hex');

    const order = await PurchaseOrder.create({
      ...data,
      buyerId: req.user.sub,
      idempotencyKey,
      requestHash,
    });
    res.status(order.idempotentReplay ? 200 : 201).json(order);
  } catch (error) {
    next(error);
  }
}

export async function listMyPurchaseOrders(req, res, next) {
  try {
    res.json(await PurchaseOrder.listForUser(req.user.sub, req.user.role));
  } catch (error) {
    next(error);
  }
}

export async function updatePurchaseOrderItemStatus(req, res, next) {
  try {
    const { status } = z.object({
      status: z.enum(['confirmed', 'completed', 'cancelled']),
    }).parse(req.body);
    const item = await PurchaseOrder.updateItemStatus(
      req.params.itemId,
      req.user.sub,
      req.user.role,
      status,
    );
    res.json(item);
  } catch (error) {
    next(error);
  }
}

export async function updatePurchaseDeliveryStatus(req, res, next) {
  try {
    const data = z.object({
      status: z.enum(['preparing', 'ready_for_pickup', 'in_transit', 'delivered']),
      note: z.string().trim().max(500).optional(),
    }).parse(req.body);
    const result = await PurchaseOrder.updateDeliveryStatus(
      req.params.itemId,
      req.user.sub,
      req.user.role,
      data.status,
      data.note || null,
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}
