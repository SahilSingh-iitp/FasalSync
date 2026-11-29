import { z } from 'zod';
import { PurchaseOrder } from '../models/PurchaseOrder.js';

const checkoutSchema = z.object({
  deliveryLocation: z.string().trim().min(3).max(220),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.coerce.number().positive(),
    pricePerUnit: z.coerce.number().nonnegative(),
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
    const order = await PurchaseOrder.create({
      ...data,
      buyerId: req.user.sub,
    });
    res.status(201).json(order);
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
